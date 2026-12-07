import { useEffect, useState, useRef } from 'react';
import type { ReactNode } from 'react';
import { useLocation, useParams } from 'wouter';
import { CheckCircle2, ClipboardCheck, RefreshCw, ShieldCheck, Sparkles, TriangleAlert } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { ProgressPanel, useEstimatedProgress } from '../components/progress-panel';
import { useWritingProgress, WRITING_STEPS } from '../components/writing-progress';
import type { ArticleOutline } from '@yellowlime/api-client-react';
import { ConceptButtons } from '../components/concept-buttons';
import { notifyTaskDone, prepareTaskNotifications } from '../lib/task-notify';
import { useListPartners, useListYellowlimers, useGetSeoResearch, getGetSeoResearchQueryKey, useGetPartnerProfile, getGetPartnerProfileQueryKey, useListArticleGenerations, getListArticleGenerationsQueryKey, useGenerateArticleGeneration, useSuggestArticleOutline } from '@yellowlime/api-client-react';
import { now, withLinks, id, dateLabel, dateTimeLabel, getPartnerName, useStudio } from '../lib/studio';
import { PageHeader, SectionCard, WorkflowHeader, MissingState } from '../components/studio-ui';

export function ArticlePage() {
  const { id: assignmentId } = useParams<{ id: string }>();
  const { data, updateAssignment, addToast } = useStudio();
  const { data: dbPartners = [] } = useListPartners();
  const { data: yellowlimers = [] } = useListYellowlimers();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  
  const assignment = data.assignments.find((item) => item.id === assignmentId);
  const partnerName = assignment ? getPartnerName(data.partners, dbPartners, assignment.partnerId) : undefined;
  const assignmentRef = useRef(assignment);
  assignmentRef.current = assignment;

  const briefingDbId = assignment?.briefingDbId;
  const partnerId = assignment?.partnerId && !assignment.partnerId.startsWith('partner-') ? Number(assignment.partnerId) : undefined;
  
  const { data: profile } = useGetPartnerProfile(partnerId!, {
    query: { enabled: !!partnerId, queryKey: getGetPartnerProfileQueryKey(partnerId!) }
  });
  
  const { data: seoResearch } = useGetSeoResearch(briefingDbId!, {
    query: {
      enabled: !!briefingDbId,
      queryKey: getGetSeoResearchQueryKey(briefingDbId!),
      refetchInterval: (q) => (q.state.data?.apiStatus === 'pending' ? 2000 : false),
    }
  });

  // Id of the newest version when "Artikel schrijven" was clicked (undefined = not starting).
  const startedFromId = useRef<number | null | undefined>(undefined);
  const { data: generations = [] } = useListArticleGenerations(briefingDbId!, {
    query: {
      enabled: !!briefingDbId,
      queryKey: getListArticleGenerationsQueryKey(briefingDbId!),
      refetchInterval: (query) => {
        const d = query.state.data;
        if (d && d.length > 0 && d[0].articleStatus === 'Artikel wordt geschreven') return 2000;
        // A new attempt was just started but is not in the list yet.
        if (startedFromId.current !== undefined) return 2000;
        return false;
      }
    }
  });

  const generateMutation = useGenerateArticleGeneration();
  const outlineMutation = useSuggestArticleOutline();
  const [outline, setOutline] = useState<ArticleOutline | null>(null);
  // Estimated progress for the two long AI steps (no exact progress is available for them).
  // The request stays open until the concept page is made too, so only the
  // new version's own status says whether the article is still being written.
  const startingNew = generateMutation.isPending && startedFromId.current !== undefined && (generations[0]?.id ?? null) === startedFromId.current;
  if (startedFromId.current !== undefined && !startingNew && (generations[0]?.id ?? null) !== startedFromId.current) startedFromId.current = undefined;
  const writingNow = generations[0]?.articleStatus === 'Artikel wordt geschreven' || startingNew;
  const writing = useWritingProgress(writingNow ? generations[0]?.articleStatus === 'Artikel wordt geschreven' ? generations[0].id : null : undefined);
  const outlinePct = useEstimatedProgress(outlineMutation.isPending, 35_000);
  
  const latestGen = generations[0];
  const lastLoggedStatus = useRef<string | null>(null);

  useEffect(() => {
    if (!latestGen || !assignmentRef.current) return;
    const current = assignmentRef.current;
    
    if (lastLoggedStatus.current !== latestGen.articleStatus) {
      lastLoggedStatus.current = latestGen.articleStatus;
      
      let nextStatus = current.status;
      let logStep = '';
      let logStatus = '';
      let logDetail = '';
      
      if (latestGen.articleStatus === 'Artikel wordt geschreven') {
        logStep = 'Artikel wordt geschreven';
        logStatus = 'current';
        logDetail = 'Yellowlime AI Agent schrijft het conceptartikel.';
      } else if (latestGen.articleStatus === 'Wacht op controle' || latestGen.articleStatus === 'Concept gereed') {
        nextStatus = 'in_review';
        logStep = 'Wacht op controle';
        logStatus = 'complete';
        logDetail = 'Het conceptartikel is klaar voor controle.';
      } else if (latestGen.articleStatus === 'Generatie mislukt') {
        logStep = 'Generatie mislukt';
        logStatus = 'warn';
        logDetail = latestGen.failureMessage || 'Er is een fout opgetreden bij het genereren.';
      }
      
      if (logStep) {
        updateAssignment({
          ...current,
          status: nextStatus,
          updatedAt: now(),
          logs: [{ id: id('log-gen'), step: logStep, status: logStatus, detail: logDetail, createdAt: now() }, ...current.logs]
        });
      }
    }
  }, [latestGen, updateAssignment]);

  if (!assignment || !partnerName) return <MissingState />;
  
  if (!briefingDbId) {
    const article = assignment.article;
    const improve = () => { if (!article || assignment.versions.length >= 3) return; const improved = { ...article, id: id('version'), versionNumber: assignment.versions.length + 1, authorType: 'claude' as const, reason: `Verbeteringsronde ${assignment.versions.length}`, createdAt: now(), content: `${article.content}\n\n## Een notitie over kiezen met vertrouwen\n\nHet beste paar is niet degene met de grootste belofte. Het is degene waarvan de materialen, pasvorm en onderhoudsplan logisch zijn voor jouw daadwerkelijke week.` }; updateAssignment({ ...assignment, article: improved, versions: [improved, ...assignment.versions], updatedAt: now(), logs: [...assignment.logs, { id: id('log'), step: `Verbeteringsronde ${assignment.versions.length}`, status: 'complete', detail: 'Legatum structuur en details toegevoegd.', createdAt: now() }] }); addToast(`Verbeteringsronde ${assignment.versions.length} voltooid.`); };
    return <><WorkflowHeader assignment={assignment} step={2} /><PageHeader eyebrow={`Gegenereerd artikel (Legacy) / ${partnerName}`} title={assignment.subject} description="Een legacy gegenereerd concept. Niets wordt gepubliceerd zonder menselijke beslissing." action={<span className="status-pill status-review"><Sparkles size={12} />Legacy</span>} />
      {!article ? <div className="card empty-state"><Sparkles size={30} /><h3>Nog geen artikel concept</h3></div> : <div className="article-layout"><article className="card article-paper"><div className="article-kicker">Northstar redactioneel / conceptversie · v{article.versionNumber}</div><h1 data-testid="text-article-title">{assignment.subject}</h1><p className="article-dek">{article.metaDescription}</p><div className="article-body" data-testid="content-article-body">{article.content.split('\n').map((paragraph, index) => paragraph.startsWith('## ') ? <h2 key={index}>{paragraph.replace('## ', '')}</h2> : <p key={index}>{paragraph}</p>)}</div></article><aside className="side-stack"><SectionCard title="Eerdere versies" subtitle={`${assignment.versions.length} opgeslagen versie${assignment.versions.length === 1 ? '' : 's'}`}><div className="version-list">{assignment.versions.map((version) => <div className="version-row" key={version.id}><div><strong>v{version.versionNumber} · {version.authorType === 'claude' ? 'Claude' : 'Yellowlimer'}</strong><span>{version.reason}</span></div><span>{dateLabel(version.createdAt)}</span></div>)}</div></SectionCard><div style={{ display: 'grid', gap: 8 }}><button className="button button-ghost" disabled={assignment.versions.length >= 3} onClick={improve}><RefreshCw size={15} />Start verbeteringsronde</button><button className="button button-primary" onClick={() => setLocation(`/assignments/${assignment.id}/review`)}><ClipboardCheck size={15} />Open menselijke beoordeling</button></div></aside></div>}
    </>;
  }

  const isProfileApproved = profile?.profileStatus === 'Goedgekeurd' && !!profile?.approvedProfile;
  const isSeoSuccess = seoResearch?.apiStatus === 'success';
  const hasReviewer = !!assignment.reviewerId;
  const hasContent = !!assignment.subject && !!assignment.contentGoal;
  
  const researchRunning = seoResearch?.apiStatus === 'pending';
  const canGenerate = isProfileApproved && hasReviewer && hasContent && !researchRunning;
  const isPending = writingNow;

  // Notify when an article that was being written is finished (or failed).
  const notifiedStatus = useRef<string | undefined>(undefined);
  useEffect(() => {
    const status = latestGen?.articleStatus;
    const before = notifiedStatus.current;
    notifiedStatus.current = status;
    if (before !== 'Artikel wordt geschreven' || status === before) return;
    if (status === 'Wacht op controle' || status === 'Concept gereed') {
      notifyTaskDone({ title: 'Artikel is klaar', body: 'Het conceptartikel staat klaar voor controle.' });
    } else if (status === 'Generatie mislukt') {
      notifyTaskDone({ title: 'Artikel schrijven is mislukt', body: latestGen?.failureMessage || 'Probeer het opnieuw.', ok: false });
    }
  }, [latestGen?.articleStatus, latestGen?.failureMessage]);

  const handleOutline = () => {
    if (!canGenerate || isPending || outlineMutation.isPending) return;
    prepareTaskNotifications();
    outlineMutation.mutate({ briefingId: briefingDbId }, {
      onSuccess: (proposal) => {
        setOutline(proposal);
        notifyTaskDone({ title: 'Opzet is klaar', body: 'Bekijk de opzet, pas hem aan en keur hem goed.' });
      },
      onError: (error) => {
        const message = (error as { data?: { error?: string } })?.data?.error ?? 'De opzet kon niet worden gemaakt. Probeer het opnieuw.';
        addToast(message);
        notifyTaskDone({ title: 'Opzet maken is mislukt', body: message, ok: false });
      },
    });
  };

  const handleGenerate = (approved: ArticleOutline | null = null, restart = false) => {
    if (!canGenerate || (isPending && !restart)) return;
    prepareTaskNotifications();
    const listKey = getListArticleGenerationsQueryKey(briefingDbId);
    const previousId = generations[0]?.id ?? null;
    startedFromId.current = previousId;
    // The server answers this request only when the whole article is written
    // (a few minutes). The new attempt is saved within a second, so start
    // following its progress right away instead of waiting for that answer.
    setTimeout(() => { void queryClient.invalidateQueries({ queryKey: listKey }); }, 1500);
    generateMutation.mutate({ briefingId: briefingDbId, data: approved ? { outline: approved } : undefined }, {
      onSuccess: () => {
        setOutline(null);
        void queryClient.invalidateQueries({ queryKey: listKey });
      },
      onError: async (error) => {
        if (startedFromId.current === previousId) startedFromId.current = undefined;
        await queryClient.invalidateQueries({ queryKey: listKey });
        const latest = queryClient.getQueryData<Array<{ id: number; articleStatus?: string }>>(listKey)?.[0];
        // A new attempt exists and is still being written (or done): only the
        // connection dropped, the writing itself goes on.
        if (latest && latest.id !== previousId && latest.articleStatus !== 'Generatie mislukt') return;
        const reason = (error as { data?: { error?: string } })?.data?.error;
        addToast(reason ? `Het schrijven kon niet starten: ${reason}` : 'Het schrijven kon niet starten. Controleer je verbinding en probeer het opnieuw.');
      }
    });
  };

  // "Artikel schrijven" on the briefing page opens this page with ?schrijf=1:
  // start writing straight away (once), so nobody has to click twice.
  const autoStarted = useRef(false);
  useEffect(() => {
    if (autoStarted.current || !new URLSearchParams(window.location.search).has('schrijf')) return;
    if (!canGenerate || isPending || !profile) return;
    autoStarted.current = true;
    window.history.replaceState(null, '', window.location.pathname);
    handleGenerate(null);
  });

  const inline = (text: string) => withLinks(text.replace(/\*\*([^*]+)\*\*/g, '$1'));
  const safeRender = (text: string) => {
    if (!text) return null;
    const out: ReactNode[] = [];
    const lines = text.split('\n');
    for (let index = 0; index < lines.length; index++) {
      // A '> ' blockquote, such as the 'In het kort' summary, becomes one box.
      if (lines[index].trim().startsWith('>')) {
        const quote: string[] = [];
        while (index < lines.length && lines[index].trim().startsWith('>')) quote.push(lines[index++].trim().replace(/^>\s?/, ''));
        index--;
        const [first, ...rest] = quote.filter((line) => line.trim());
        const isTitle = first && !/^[-*]\s/.test(first);
        const items = (isTitle ? rest : [first, ...rest]).filter(Boolean);
        out.push(<aside key={`q${index}`} className="takeaways">{isTitle && <strong>{first.replace(/\*\*/g, '')}</strong>}<ul>{items.map((item, i) => <li key={i}>{inline(item.replace(/^[-*]\s+/, ''))}</li>)}</ul></aside>);
        continue;
      }
      out.push(renderLine(lines[index], index));
    }
    return out;
  };
  const renderLine = (paragraph: string, index: number): ReactNode => {
    if (/^\s*[-*]\s+/.test(paragraph)) return <p key={index} className="md-bullet">{inline(paragraph.replace(/^\s*[-*]\s+/, ''))}</p>;
    return [paragraph].map((paragraph) => {
      if (paragraph.trim().startsWith('### ')) return <h3 key={index} style={{fontSize: '18px', fontWeight: 600, margin: '20px 0 10px'}}>{paragraph.replace('### ', '')}</h3>;
      if (paragraph.trim().startsWith('## ')) return <h2 key={index}>{paragraph.replace('## ', '')}</h2>;
      if (paragraph.trim().startsWith('# ')) return <h1 key={index} style={{fontSize:'24px', fontWeight: 700, margin:'24px 0 12px'}}>{paragraph.replace('# ', '')}</h1>;
      if (paragraph.trim() === '') return <br key={index} />;
      return <p key={index}>{inline(paragraph)}</p>;
    })[0];
  };

  return (
    <>
      <WorkflowHeader assignment={assignment} step={2} />
      <PageHeader 
        eyebrow={`Gegenereerd artikel / ${partnerName}`} 
        title={assignment.subject} 
        description="Een AI gegenereerd concept gebaseerd op de briefing en goedgekeurde partnercontext." 
        action={<span className="status-pill status-review"><Sparkles size={12} />Yellowlime AI Agent</span>} 
      />

      <div className="article-layout">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {(!latestGen || latestGen.articleStatus === 'Generatie mislukt') && (
            <div className="card section-card">
              <div className="section-title">
                <div>
                  <h2>Conceptartikel</h2>
                  <p>Klik om een nieuw artikel te genereren op basis van de huidige briefing en partner context.</p>
                </div>
              </div>

              {researchRunning && (
                <div className="callout" data-testid="seo-running-notice" style={{ marginBottom: 20 }}>
                  <RefreshCw size={16} className="animate-spin" />
                  <p>Het SEO-onderzoek loopt nog. Zodra het klaar is, kun je het artikel laten schrijven.</p>
                </div>
              )}
              {!isSeoSuccess && !researchRunning && (
                <div className="callout" data-testid="seo-optional-notice" style={{ marginBottom: 20 }}>
                  <TriangleAlert size={16} />
                  <p>SEO-onderzoek is niet beschikbaar. Je kunt doorgaan; het onderwerp van de briefing wordt als hoofdzoekwoord gebruikt.</p>
                </div>
              )}
              
              {!(isProfileApproved && hasReviewer && hasContent) && (
                <div style={{ marginBottom: '20px', padding: '15px', background: 'hsl(var(--destructive)/.1)', borderRadius: '8px', border: '1px solid hsl(var(--destructive)/.2)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'hsl(var(--destructive))', fontWeight: 600, marginBottom: '10px' }}>
                    <TriangleAlert size={16} /> Voorwaarden voor generatie
                  </div>
                  <ul className="bullet-list" style={{ color: 'hsl(var(--destructive))' }}>
                    {!isProfileApproved && <li data-testid="prerequisite-profile">Keur eerst het partnerprofiel goed.</li>}
                    {!hasReviewer && <li data-testid="prerequisite-reviewer">Er is geen controleur (reviewer) toegewezen.</li>}
                    {!hasContent && <li data-testid="prerequisite-content">Onderwerp en contentdoel moeten ingevuld zijn.</li>}
                  </ul>
                </div>
              )}

              {latestGen?.articleStatus === 'Generatie mislukt' && (
                <div className="empty-state" data-testid="article-generation-error" style={{ borderColor: 'hsl(var(--destructive)/.5)', marginBottom: 20 }}>
                  <TriangleAlert size={28} color="hsl(var(--destructive))" style={{ marginBottom: 10, marginInline: 'auto' }} />
                  <p>{latestGen.failureMessage || 'Er is een fout opgetreden bij de generatie.'}</p>
                </div>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button className="button button-primary" onClick={() => handleGenerate(null)} disabled={!canGenerate || isPending} data-testid="generate-article">
                  <Sparkles size={15} /> Artikel schrijven
                </button>
              </div>
              <p className="outline-hint">De Yellowlime AI Agent bepaalt zelf de opzet: hij bekijkt eerst de top 5 in Google voor het hoofdzoekwoord, kiest de koppen en de lengte, en schrijft daarna het artikel.</p>
            </div>
          )}

          {isPending && (
            <div data-testid="article-generation-loading">
              <ProgressPanel
                title="Artikel wordt geschreven"
                subtitle={writing.minutes >= 1 ? `Bezig sinds ${writing.minutes} min · laat deze pagina open` : 'Dit kan even duren · laat deze pagina open'}
                steps={WRITING_STEPS}
                pct={writing.pct}
                note={writing.note}
                warning={writing.stalled ? 'De agent geeft al een paar minuten geen teken van leven meer. Waarschijnlijk is de verbinding weggevallen (bijvoorbeeld doordat de pagina even dicht was). Begin opnieuw; het onderzoek blijft bewaard.' : undefined}
                action={writing.stalled ? { label: 'Opnieuw beginnen', onClick: () => handleGenerate(null, true) } : undefined}
              />
            </div>
          )}

          {!isPending && (latestGen?.articleStatus === 'Wacht op controle' || latestGen?.articleStatus === 'Concept gereed') && (
            <article className="card article-paper" data-testid="generated-article">
              <div className="callout" style={{ marginBottom: 20, background: 'hsl(var(--primary)/.15)', color: 'hsl(81 50% 28%)' }}>
                <CheckCircle2 size={16} /> 
                <p>Het conceptartikel is klaar voor controle.</p>
              </div>
              
              <div className="article-kicker">
                {partnerName} redactioneel · Gegenereerd op {dateTimeLabel(latestGen.generatedAt)}
              </div>
              <h1 data-testid="article-title">{latestGen.title || assignment.subject}</h1>
              <p className="article-dek">{latestGen.metaDescription}</p>
              
              <div className="article-body" data-testid="article-full-content" style={{ marginTop: '24px' }}>
                {safeRender(latestGen.fullArticle)}
              </div>
            </article>
          )}
        </div>

        <aside className="side-stack">
          {latestGen?.fullArticle && latestGen.articleStatus !== 'Artikel wordt geschreven' && <ConceptButtons genId={latestGen.id} onError={addToast} />}
          {latestGen && (
            <SectionCard title="Generatie Details" subtitle="Metadata van deze versie">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '12px' }}>
                <div>
                  <strong style={{ display: 'block', color: 'hsl(var(--muted-foreground))' }}>Model</strong>
                  <div>{latestGen.claudeModelName || 'Onbekend'}</div>
                </div>
                <div>
                  <strong style={{ display: 'block', color: 'hsl(var(--muted-foreground))' }}>Primaire Zoekwoord</strong>
                  <div>{latestGen.primaryKeyword || '—'}</div>
                </div>
                <div>
                  <strong style={{ display: 'block', color: 'hsl(var(--muted-foreground))' }}>Meta Titel</strong>
                  <div>{latestGen.metaTitle || '—'}</div>
                </div>
                <div>
                  <strong style={{ display: 'block', color: 'hsl(var(--muted-foreground))' }}>Toegewezen aan</strong>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
                    {yellowlimers.find(y => y.id === latestGen.yellowlimerId)?.name || 'Onbekend'}
                  </div>
                </div>
              </div>
            </SectionCard>
          )}

          {generations.length > 0 && (
            <SectionCard title="Versiegeschiedenis" subtitle={`${generations.length} gegenereerde versie${generations.length === 1 ? '' : 's'}`}>
              <div className="version-list">
                {generations.map((gen, idx) => (
                  <div className="version-row" key={gen.id}>
                    <div>
                      <strong>v{generations.length - idx} · Yellowlime AI Agent</strong>
                      <span>{gen.articleStatus}</span>
                    </div>
                    <span>{dateLabel(gen.generatedAt)}</span>
                  </div>
                ))}
              </div>
            </SectionCard>
          )}

          <div className="callout">
            <ShieldCheck size={16} />
            <span>Dit gegenereerde artikel is in leesmodus. De latere review flow staat bewerkingen toe.</span>
          </div>

          {(!isPending && (latestGen?.articleStatus === 'Wacht op controle' || latestGen?.articleStatus === 'Concept gereed')) && (
            <div style={{ display: 'grid', gap: 8 }}>
              <button className="button button-primary" onClick={() => setLocation(`/assignments/${assignment.id}/review`)} data-testid="button-open-review">
                <ClipboardCheck size={15} /> Door naar menselijke beoordeling
              </button>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
