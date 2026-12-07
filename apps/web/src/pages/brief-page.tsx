import { useEffect, useRef } from 'react';
import { Link, useLocation, useParams } from 'wouter';
import { BarChart3, RefreshCw, Sparkles, TriangleAlert } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { ProgressPanel, useEstimatedProgress } from '../components/progress-panel';
import { SeoResearchView } from '../components/seo-research-view';
import { useListPartners, useCreateArticle, useGetSeoResearch, getGetSeoResearchQueryKey, useRunSeoResearch } from '@yellowlime/api-client-react';
import { Status, now, id, getPartnerName, makeBrief, useStudio } from '../lib/studio';
import { PageHeader, WorkflowHeader, MissingState } from '../components/studio-ui';

export function BriefPage() {
  const { id: assignmentId } = useParams<{ id: string }>();
  const { data, updateAssignment, addToast } = useStudio();
  const { data: dbPartners = [] } = useListPartners();
  const [, setLocation] = useLocation();
  const createArticle = useCreateArticle();
  const queryClient = useQueryClient();
  
  const assignment = data.assignments.find((item) => item.id === assignmentId);
  const partnerName = assignment ? getPartnerName(data.partners, dbPartners, assignment.partnerId) : undefined;
  
  const briefingDbId = assignment?.briefingDbId;
  const assignmentRef = useRef(assignment);
  assignmentRef.current = assignment;

  const { data: seoResearch } = useGetSeoResearch(briefingDbId!, {
    query: {
      enabled: !!briefingDbId,
      queryKey: getGetSeoResearchQueryKey(briefingDbId!),
      refetchInterval: (query) => {
        const d = query.state.data;
        return (!d || d.apiStatus === 'pending') ? 2000 : false;
      }
    }
  });

  const runSeoResearch = useRunSeoResearch();
  // While Semrush is still researching you cannot continue to the article.
  const researchBusy = Boolean(briefingDbId) && (!seoResearch || seoResearch.apiStatus === 'pending' || runSeoResearch.isPending);
  const researchPct = useEstimatedProgress(researchBusy, 12_000);

  const apiStatus = seoResearch?.apiStatus;
  const seoMessage = seoResearch?.message;

  useEffect(() => {
    const currAssignment = assignmentRef.current;
    if (!currAssignment || !apiStatus || currAssignment.seoResearchStatus === apiStatus) return;
    
    const newLogs = [...currAssignment.logs];
    const logId = id('log-seo');
    
    if (apiStatus === 'pending') {
      newLogs.unshift({ id: logId, step: 'SEO onderzoek bezig', status: 'current', detail: 'De SEO agent zoekt naar zoekwoorden en concurrenten.', createdAt: now() });
    } else if (apiStatus === 'success') {
      newLogs.unshift({ id: logId, step: 'SEO onderzoek voltooid', status: 'complete', detail: 'Semrush gegevens zijn succesvol opgehaald.', createdAt: now() });
    } else if (apiStatus === 'failed') {
      newLogs.unshift({ id: logId, step: 'SEO onderzoek mislukt', status: 'warn', detail: seoMessage || 'Er is een fout opgetreden bij het ophalen.', createdAt: now() });
    }
    
    updateAssignment({ ...currAssignment, seoResearchStatus: apiStatus, logs: newLogs, updatedAt: now() });
  }, [apiStatus, seoMessage, updateAssignment]);

  const handleRerunSeoResearch = () => {
    if (!briefingDbId) return;
    if (window.confirm('Weet je zeker dat je het SEO onderzoek opnieuw wilt uitvoeren? Elke uitvoering kost Semrush API eenheden.')) {
       const currAssignment = assignmentRef.current;
       if (currAssignment) {
         updateAssignment({
           ...currAssignment,
           seoResearchStatus: 'pending',
           logs: [{ id: id('log-rerun'), step: 'SEO onderzoek bezig', status: 'current', detail: 'Onderzoek wordt opnieuw uitgevoerd.', createdAt: now() }, ...currAssignment.logs],
           updatedAt: now()
         });
       }

       runSeoResearch.mutate({ briefingId: briefingDbId }, {
         onSuccess: () => {
           queryClient.invalidateQueries({ queryKey: getGetSeoResearchQueryKey(briefingDbId) });
         }
       });
    }
  };

  if (!assignment || !partnerName) return <MissingState />;
  const briefing = assignment.seoBriefing;
  const generateBrief = () => { const next = { ...assignment, seoBriefing: makeBrief(assignment.subject), status: 'brief_ready' as Status, updatedAt: now(), logs: [...assignment.logs, { id: id('log'), step: 'SEO-briefing gegenereerd', status: 'complete', detail: 'Mock Semrush onderwerp, intentie en concurrent signalen zijn klaar.', createdAt: now() }] }; updateAssignment(next); addToast('Mock Semrush briefing gegenereerd.'); };
  


const writeButton = researchBusy
    ? <button type="button" className="button button-primary seo-cta" disabled title="Wacht tot het SEO-onderzoek klaar is" data-testid="button-goto-article-generation"><RefreshCw size={15} className="animate-spin" /> Wacht op het SEO-onderzoek…</button>
    : <Link className="button button-primary seo-cta" href={`/assignments/${assignment.id}/article?schrijf=1`} data-testid="button-goto-article-generation"><Sparkles size={15} /> Artikel schrijven</Link>;
  const showHead = !briefing || !(seoResearch?.apiStatus === 'success');

  return <><WorkflowHeader assignment={assignment} step={1} />{showHead && <PageHeader eyebrow={`Briefing · ${partnerName}`} title={assignment.subject} description="Het SEO-onderzoek wordt klaargezet." />}
    {!briefing ? <div className="card empty-state"><BarChart3 size={30} /><h3>Briefing nog niet aangemaakt</h3><p>Maak eerst de briefing aan voor deze opdracht.</p><button className="button button-primary" onClick={generateBrief} data-testid="button-generate-brief"><Sparkles size={15} />Briefing aanmaken</button></div> : <>
      
      <div className="brief-block" style={{ marginTop: 6 }}>
        {!briefingDbId ? (
          <p className="link-muted" style={{ fontSize: 13 }}>Dit is een verouderde opdracht zonder API-koppeling. SEO onderzoek is niet beschikbaar.</p>
        ) : (!seoResearch || seoResearch.apiStatus === 'pending') ? (
          <div data-testid="research-status-pending">
            <ProgressPanel
              title="SEO-onderzoek in Semrush"
              subtitle="Duurt meestal 5 tot 15 seconden · daarna kun je verder naar het artikel"
              steps={[
                { label: 'Hoofdzoekwoord en zoekvolume', at: 0 },
                { label: 'Verwante zoekwoorden', at: 30 },
                { label: 'Vragen die mensen stellen', at: 55 },
                { label: 'Top 5 in Google', at: 75 },
              ]}
              pct={researchPct}
              testId="research-progress"
            />
          </div>
        ) : seoResearch.apiStatus === 'failed' ? (
          <div className="empty-state" data-testid="research-status-failed" style={{ borderColor: 'hsl(var(--destructive)/.5)' }}>
            <TriangleAlert size={28} color="hsl(var(--destructive))" style={{ marginBottom: 10, marginInline: 'auto' }} />
            <p>{seoResearch.message || 'Er is een fout opgetreden bij het SEO onderzoek.'}</p>
            <button className="button button-danger" onClick={handleRerunSeoResearch} data-testid="button-rerun-research" style={{ marginTop: 15 }} disabled={runSeoResearch.isPending}>
              SEO onderzoek opnieuw uitvoeren
            </button>
          </div>
        ) : seoResearch.apiStatus === 'success' ? (
          <div>
            <SeoResearchView research={{ ...seoResearch, createdAt: seoResearch.researchedAt }} eyebrow={`Briefing · ${partnerName}`} title={assignment.subject} action={writeButton} />
            <div className="seo-footer">
              <button className="button button-ghost button-small" onClick={handleRerunSeoResearch} data-testid="button-rerun-research" disabled={runSeoResearch.isPending}>
                <RefreshCw size={14} className={runSeoResearch.isPending ? 'animate-spin' : ''} /> Onderzoek opnieuw doen
              </button>
            </div>
          </div>
        ) : null}
      </div>
      
      {!(seoResearch?.apiStatus === 'success') && <div className="seo-continue">{writeButton}</div>}</>}
  </>;
}
