import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'wouter';
import { BookOpen, CheckCircle2, ClipboardCheck, FileEdit, Info, LockKeyhole, Send, ShieldCheck, XCircle } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { InternalLinksCard } from '../components/internal-links';
import { ArticleQualityCard } from '../components/article-quality';
import { useListPartners, useListYellowlimers, useCreateArticleReview } from '@yellowlime/api-client-react';
import { Assignment, now, id, getPartnerName, useStudio, getPartner } from '../lib/studio';
import { InlineAvatar, PageHeader, WorkflowHeader, MissingState } from '../components/studio-ui';

export function ReviewPage() {
  const { id: assignmentId } = useParams<{ id: string }>();
  const { data, updateAssignment, addToast } = useStudio();
  const { data: dbPartners = [] } = useListPartners();
  const { data: yellowlimers = [] } = useListYellowlimers();
  const [location, setLocation] = useLocation();
  const createArticleReview = useCreateArticleReview();
  const queryClient = useQueryClient();
  
  const assignment = data.assignments.find((item) => item.id === assignmentId);
  const partnerName = assignment ? getPartnerName(data.partners, dbPartners, assignment.partnerId) : undefined;
  const partner = assignment ? getPartner(data, assignment.partnerId) : undefined;
  const reviewer = yellowlimers.find(y => y.id === assignment?.reviewerId);
  
  const [content, setContent] = useState(assignment?.article?.content ?? '');
  const [feedback, setFeedback] = useState(assignment?.review?.feedback ?? '');
  useEffect(() => { if (assignment?.article?.content && !content) setContent(assignment.article.content); }, [assignment?.article?.content, content]);
  if (!assignment || !partnerName) return <MissingState />;
  
  const saveEdit = () => { if (!assignment.article) return; const edited = { ...assignment.article, id: id('version'), versionNumber: assignment.versions.length + 1, content, authorType: 'human' as const, reason: 'Menselijke redactionele bewerking', createdAt: now() }; updateAssignment({ ...assignment, article: edited, versions: [edited, ...assignment.versions], updatedAt: now(), logs: [...assignment.logs, { id: id('log'), step: 'Menselijke bewerking opgeslagen', status: 'complete', detail: 'Het concept is bewerkt door de redacteur.', createdAt: now() }] }); addToast('Menselijke bewerking opgeslagen als een nieuwe versie.'); };
  
  const decide = (decision: 'approved' | 'rejected') => { 
    if (!assignment.article) return; 
    
    // Save to database if we have an article DB ID
    if (assignment.articleDbId) {
      createArticleReview.mutate({
        data: {
          articleId: assignment.articleDbId,
          correctedTitle: assignment.article.metaTitle, // in a real app this might be editable
          correctedContent: content,
          correctedMetaTitle: assignment.article.metaTitle,
          correctedMetaDescription: assignment.article.metaDescription,
          reviewerExplanation: feedback || null,
          reviewStatus: decision
        }
      }, {
        onSuccess: () => {
          // invalidate reviews query
          queryClient.invalidateQueries({ queryKey: ['/api/article-reviews'] }); // the generated key is getListArticleReviewsQueryKey()
        }
      });
    }

    const next: Assignment = { ...assignment, status: decision === 'approved' ? 'approved' : 'rejected', review: { status: decision, feedback, reviewedAt: now() }, updatedAt: now(), logs: [...assignment.logs, { id: id('log'), step: decision === 'approved' ? 'Menselijk goedgekeurd' : 'Aanpassingen aangevraagd', status: 'complete', detail: feedback || (decision === 'approved' ? 'Goedgekeurd voor de publicatiepoort.' : 'Afgewezen in afwachting van redactionele wijzigingen.'), createdAt: now() }] }; 
    updateAssignment(next); 
    addToast(decision === 'approved' ? 'Goedgekeurd. Publicatievoorbeeld is nu ontgrendeld.' : 'Aanpassingen aangevraagd. De publicatiepoort blijft gesloten.'); 
  };
  
  const makeReady = () => { if (assignment.review?.status !== 'approved') return; updateAssignment({ ...assignment, status: 'ready', updatedAt: now(), logs: [...assignment.logs, { id: id('log'), step: 'Gemarkeerd als klaar', status: 'complete', detail: 'Menselijke goedkeuring bevestigd; WordPress voorbeeld kan geopend worden.', createdAt: now() }] }); addToast('Opdracht gemarkeerd als klaar voor publicatie.'); };
  const previewUnlocked = assignment.review?.status === 'approved' || assignment.status === 'ready';
  
  return <><WorkflowHeader assignment={assignment} step={3} /><PageHeader eyebrow={`Menselijke poort / ${partnerName}`} title="Maak de beslissing" description="Lees het artikel als editor, maak eventuele laatste wijzigingen, en keur expliciet goed voordat het publicatievoorbeeld geopend kan worden." action={<span className="status-pill status-review"><ShieldCheck size={12} />Menselijk gecontroleerde poort</span>} />
    {!assignment.article ? <div className="card empty-state"><ClipboardCheck size={30} /><h3>Nog niets te beoordelen</h3><p>Genereer eerst een artikel. De beoordelingspoort opent alleen voor een echt concept.</p><Link className="button button-primary" href={`/assignments/${assignment.id}/brief`} data-testid="button-review-return-brief">Terug naar briefing</Link></div> : <div className="review-layout"><section className="card section-card"><div className="section-title"><div><h2>Redactioneel canvas</h2><p>Bewerk direct. Opslaan creëert een menselijk geschreven versie.</p></div><span className="eyebrow">v{assignment.article.versionNumber} · {assignment.article.authorType === 'human' ? 'menselijk' : 'claude'}</span></div><textarea className="textarea editor" value={content} onChange={(event) => setContent(event.target.value)} data-testid="textarea-review-article" /><div className="form-actions" style={{ marginTop: 14 }}><button className="button button-ghost" onClick={saveEdit} data-testid="button-save-review-edit"><FileEdit size={15} />Menselijke bewerking opslaan</button></div><div style={{ marginTop: 16 }}><InternalLinksCard partnerId={/^\d+$/.test(String(assignment.partnerId)) ? Number(assignment.partnerId) : null} subject={assignment.subject} content={content} onApply={setContent} approved={assignment.review?.status === 'approved' || assignment.status === 'approved' || assignment.status === 'ready'} /></div><div style={{ marginTop: 16 }}><ArticleQualityCard content={content} primaryKeyword={assignment.seoBriefing?.primaryKeyword || assignment.subject} metaTitle={assignment.article.metaTitle} metaDescription={assignment.article.metaDescription} /></div></section><aside className="card gate-card">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20, padding: 12, background: 'hsl(var(--muted))', borderRadius: 8 }}>
        {reviewer ? (
          <>
            <InlineAvatar type={reviewer.avatarType} value={reviewer.avatarValue} />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 10, color: 'hsl(var(--muted-foreground))', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Toegewezen controleur</div>
              <div style={{ fontSize: 13, fontWeight: 600 }}>{reviewer.name}</div>
            </div>
          </>
        ) : (
          <div style={{ fontSize: 12, color: 'hsl(var(--muted-foreground))' }}>Geen controleur toegewezen of controleur verwijderd.</div>
        )}
      </div>
      <div className="eyebrow">Publicatiepoort</div><h2 style={{ fontSize: 20, margin: '8px 0 0' }}>Menselijke goedkeuring vereist</h2><div className={`gate-state ${previewUnlocked ? 'unlocked' : 'locked'}`} data-testid="status-publication-gate">{previewUnlocked ? <strong><CheckCircle2 size={16} />Voorbeeld ontgrendeld</strong> : <strong><LockKeyhole size={16} />Voorbeeld gesloten</strong>}<p>{previewUnlocked ? 'Dit artikel heeft een expliciete menselijke goedkeuring. Je kan het mock WordPress voorbeeld inspecteren.' : 'Automatische controles en AI-generatie zijn geen goedkeuring. Beoordeel en keur dit artikel goed om verder te gaan.'}</p></div><div className="field"><label htmlFor="feedback">Beoordelingsnotitie <span>optioneel</span></label><textarea id="feedback" className="textarea" style={{ minHeight: 78 }} value={feedback} onChange={(event) => setFeedback(event.target.value)} placeholder="Wat heb je besloten, en waarom?" data-testid="textarea-review-feedback" /></div><div className="gate-actions" style={{ marginTop: 15 }}><button className="button button-primary" onClick={() => decide('approved')} disabled={assignment.status === 'approved' || assignment.status === 'ready' || createArticleReview.isPending} data-testid="button-approve-article"><CheckCircle2 size={15} />Artikel goedkeuren</button><button className="button button-danger" onClick={() => decide('rejected')} disabled={createArticleReview.isPending} data-testid="button-reject-article"><XCircle size={15} />Aanpassingen aanvragen</button>{assignment.review?.status === 'approved' && assignment.status !== 'ready' && <button className="button button-ink" onClick={makeReady} data-testid="button-mark-ready"><Send size={15} />Markeren als klaar voor publicatie</button>}<button className="button button-ghost" disabled={!previewUnlocked} onClick={() => setLocation(`${location}?preview=1`)} data-testid="button-wordpress-preview"><LockKeyhole size={14} />WordPress publicatievoorbeeld</button></div>{location.includes('?preview=1') && previewUnlocked && <div className="callout" style={{ marginTop: 14 }}><BookOpen size={15} /><span><strong>Mock WordPress voorbeeld</strong><br />Alleen een voorbeeld — er is geen artikel gepubliceerd. Bestemming: {partner?.wordpressUrl || 'WordPress URL niet geconfigureerd'}.</span></div>}<div className="callout" style={{ marginTop: 14 }}><Info size={15} /><span>Yellowlime is de eindverantwoordelijke. Een voldoende score is bewijs, geen toestemming.</span></div></aside></div>}
  </>;
}
