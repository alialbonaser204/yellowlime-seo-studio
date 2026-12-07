/**
 * Optimising existing articles: the five worst performing articles of a
 * partner (with reasons), and a background job that rewrites a chosen one.
 */
import { and, desc, eq, isNull } from "drizzle-orm";
import { Router, type IRouter } from "express";
import { articleOptimizationsTable, db, partnerProfilesTable, partnersTable, websiteArticlesTable } from "@yellowlime/db";
import { runInBackground } from "../lib/background";
import { currentUser } from "../lib/requestUser";
import { logger } from "../lib/logger";
import { searchConsoleQueryData } from "../services/searchConsole";
import { pageToArticle, rankUnderperformers, type Underperformer } from "../services/underperformers";
import { fetchSafe } from "../services/safeHttp";
import { runSemrushResearch } from "../services/semrush";
import { analyseSerp, serpContext } from "../services/serpAnalysis";
import { lessonsFor } from "../services/learning";
import { latestScan } from "../services/websiteScan";
import { optimizeArticle } from "../services/articleOptimizer";

const router: IRouter = Router();

/** While a job runs it writes a sign of life this often; without one for STALE_AFTER_MS it has stopped. */
const HEARTBEAT_MS = 30_000;
const STALE_AFTER_MS = 4 * 60_000;

const sameSite = (url: string, site: string) => {
  try {
    const strip = (h: string) => h.replace(/^www\./, "");
    return strip(new URL(url).hostname) === strip(new URL(site).hostname) && /^https?:$/.test(new URL(url).protocol);
  } catch { return false; }
};

router.get("/partners/:partnerId/optimize/candidates", async (req, res): Promise<void> => {
  const partnerId = Number(req.params.partnerId);
  const [partner] = await db.select().from(partnersTable).where(eq(partnersTable.id, partnerId));
  if (!partner) { res.status(404).json({ error: "Partner niet gevonden." }); return; }
  const data = await searchConsoleQueryData(partner.websiteUrl, null);
  if (!data) {
    res.json({ status: "no_gsc", message: "Voor deze partner zijn geen Search Console-gegevens beschikbaar. Verbind Google (menu, onderaan) met een account dat toegang heeft tot deze website.", candidates: [] });
    return;
  }
  const inventory = await db
    .select({ url: websiteArticlesTable.url, title: websiteArticlesTable.title, wordCount: websiteArticlesTable.wordCount, publishedAt: websiteArticlesTable.publishedAt })
    .from(websiteArticlesTable)
    .where(eq(websiteArticlesTable.partnerId, partnerId));
  const candidates = rankUnderperformers({ siteUrl: partner.websiteUrl, pagesNow: data.pagesNow, pagesBefore: data.pagesBefore, rows: data.rows, inventory });
  const scan = await latestScan(partnerId).catch(() => null);
  res.json({
    scan: scan ? { status: scan.status, articlesFound: scan.articlesFound, finishedAt: scan.finishedAt } : null,
    status: "ok",
    message: candidates.length ? null : "Er zijn geen artikelen gevonden die duidelijk slecht presteren. Laat eventueel eerst de gepubliceerde artikelen scannen bij de partner.",
    scannedArticles: inventory.length,
    candidates,
  });
});

router.get("/partners/:partnerId/optimizations", async (req, res): Promise<void> => {
  const partnerId = Number(req.params.partnerId);
  const rows = await db
    .select({ id: articleOptimizationsTable.id, url: articleOptimizationsTable.url, status: articleOptimizationsTable.status, createdAt: articleOptimizationsTable.createdAt })
    .from(articleOptimizationsTable)
    .where(eq(articleOptimizationsTable.partnerId, partnerId))
    .orderBy(desc(articleOptimizationsTable.createdAt))
    .limit(20);
  res.json(rows);
});

router.get("/optimizations/:id", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const [row] = await db
    .select({ o: articleOptimizationsTable, partnerName: partnersTable.companyName })
    .from(articleOptimizationsTable)
    .innerJoin(partnersTable, eq(partnersTable.id, articleOptimizationsTable.partnerId))
    .where(eq(articleOptimizationsTable.id, id));
  if (!row) { res.status(404).json({ error: "Niet gevonden." }); return; }
  // A job that stopped sending its heartbeat has stopped without a result
  // (the page was closed, or the connection was lost).
  const alive = Number((row.o.progress as { alive?: number } | null)?.alive ?? new Date(row.o.createdAt).getTime());
  if (row.o.status === "bezig" && Date.now() - alive > STALE_AFTER_MS) {
    await db.update(articleOptimizationsTable).set({ status: "mislukt", error: "De optimalisatie is onderbroken. Probeer het opnieuw." }).where(eq(articleOptimizationsTable.id, id));
    row.o.status = "mislukt"; row.o.error = "De optimalisatie is onderbroken. Probeer het opnieuw.";
  }
  res.json({ ...row.o, partnerName: row.partnerName });
});

router.post("/partners/:partnerId/optimize", async (req, res): Promise<void> => {
  const partnerId = Number(req.params.partnerId);
  const analysis = req.body?.analysis as Underperformer | undefined;
  const [partner] = await db.select().from(partnersTable).where(eq(partnersTable.id, partnerId));
  if (!partner) { res.status(404).json({ error: "Partner niet gevonden." }); return; }
  if (!analysis || typeof analysis.url !== "string" || !sameSite(analysis.url, partner.websiteUrl)) {
    res.status(400).json({ error: "Kies een artikel van de website van deze partner." });
    return;
  }
  const [profile] = await db.select().from(partnerProfilesTable).where(eq(partnerProfilesTable.partnerId, partnerId));
  if (!profile?.approvedProfile) { res.status(409).json({ error: "Keur eerst het partnerprofiel goed." }); return; }

  const [row] = await db
    .insert(articleOptimizationsTable)
    .values({ partnerId, url: analysis.url, analysis: analysis as unknown as Record<string, unknown>, createdBy: currentUser()?.id ?? null })
    .returning({ id: articleOptimizationsTable.id });
  // Answer right away; the page then starts the work with /run and shows
  // what the AI is doing.
  res.status(201).json({ id: row.id });
});

/** Does the actual work. Started by the result page; runs once per optimisation. */
router.post("/optimizations/:id/run", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  // Claim the job: only a job that has not started yet.
  const [job] = await db
    .update(articleOptimizationsTable)
    .set({ stage: "lezen" })
    .where(and(eq(articleOptimizationsTable.id, id), eq(articleOptimizationsTable.status, "bezig"), isNull(articleOptimizationsTable.stage)))
    .returning();
  if (!job) { res.status(202).json({ started: false }); return; }
  const [partner] = await db.select().from(partnersTable).where(eq(partnersTable.id, job.partnerId));
  const [profile] = await db.select().from(partnerProfilesTable).where(eq(partnerProfilesTable.partnerId, job.partnerId));
  const analysis = job.analysis as unknown as Underperformer;
  const partnerId = job.partnerId;
  const progress: Record<string, unknown> = {};
  let currentStage = "lezen";
  const step = (stage: string, extra: Record<string, unknown> = {}) => {
    currentStage = stage;
    Object.assign(progress, extra, { alive: Date.now() });
    return db.update(articleOptimizationsTable).set({ stage, progress: { ...progress } }).where(eq(articleOptimizationsTable.id, id));
  };

  runInBackground(async () => {
    const heartbeat = setInterval(() => { void step(currentStage).catch(() => undefined); }, HEARTBEAT_MS);
    try {
      await step("lezen");
      if (!partner || !profile?.approvedProfile) throw new Error("Keur eerst het partnerprofiel goed.");
      const page = await fetchSafe(analysis.url, { timeoutMs: 20_000 });
      if (page.status >= 400) throw new Error(`De pagina gaf een foutmelding (${page.status}).`);
      const original = pageToArticle(page.body);
      if (original.wordCount < 50) throw new Error("De tekst van de pagina kon niet worden gelezen.");
      await db.update(articleOptimizationsTable).set({ original }).where(eq(articleOptimizationsTable.id, id));

      const keyword = analysis.topQueries?.[0]?.query ?? original.title;
      await step("zoekwoord", { wordCount: original.wordCount, headings: original.fullArticle.split("\n").filter((l) => l.startsWith("## ")).length, keyword });
      let research: { keyword: string; volume: number | null; related: string[]; questions: string[] } | null = null;
      let serp: string | null = null;
      try {
        const r = await runSemrushResearch({ originalSubject: original.title, contentGoal: "Bestaand artikel optimaliseren", keyword });
        research = {
          keyword: r.selectedMainKeyword,
          volume: r.searchVolume,
          related: r.secondaryKeywords.slice(0, 10).map((k) => k.keyword),
          questions: r.relevantQuestions.slice(0, 8).map((q) => q.question),
        };
        const others = r.organicCompetitors.filter((c) => !sameSite(c.url, partner.websiteUrl));
        await step("top5", { keyword: r.selectedMainKeyword, volume: r.searchVolume, competitors: others.slice(0, 5).map((c) => c.domain) });
        const analysed = await analyseSerp(others);
        serp = serpContext(analysed);
        await step("schrijven", { competitorWords: analysed.medianWords, questions: research.questions.slice(0, 4) });
      } catch (error) {
        logger.warn({ code: "optimize_research_failed", errorType: error instanceof Error ? error.message : typeof error }, "Semrush-onderzoek voor optimalisatie mislukt");
        await step("schrijven", { noResearch: true });
      }

      const output = await optimizeArticle({
        partnerName: partner.companyName,
        profile: profile.approvedProfile!,
        analysis,
        original,
        serp,
        research,
        lessons: await lessonsFor(partnerId).catch(() => null),
      });
      await db.update(articleOptimizationsTable)
        .set({ status: "klaar", stage: "klaar", result: output.result, overview: output.overview as unknown as Record<string, unknown>, finishedAt: new Date() })
        .where(eq(articleOptimizationsTable.id, id));
    } catch (error) {
      const message = error instanceof Error && /^[A-Z]/.test(error.message) ? error.message : "Het optimaliseren is mislukt. Probeer het opnieuw.";
      logger.error({ code: "optimize_failed", errorType: error instanceof Error ? error.message.slice(0, 200) : typeof error }, "Optimalisatie mislukt");
      await db.update(articleOptimizationsTable).set({ status: "mislukt", error: message, finishedAt: new Date() }).where(eq(articleOptimizationsTable.id, id));
    } finally {
      clearInterval(heartbeat);
    }
  });

  res.status(202).json({ started: true });

});

export default router;
