import { Link } from 'wouter';
import { ArrowRight, ChevronRight, FileText, History, Plus, Users } from 'lucide-react';
import { useListPartners } from '@yellowlime/api-client-react';
import { dateLabel, dateTimeLabel, getPartnerName, useStudio } from '../lib/studio';
import { PageHeader, StatusPill, SectionCard } from '../components/studio-ui';

export function DashboardPage() {
  const { data } = useStudio();
  const { data: dbPartners = [] } = useListPartners();
  const counts = { active: data.assignments.filter((item) => ['draft', 'brief_ready', 'in_review'].includes(item.status)).length, review: data.assignments.filter((item) => item.status === 'in_review').length, approved: data.assignments.filter((item) => ['approved', 'ready'].includes(item.status)).length };
  const activities = data.assignments.flatMap((item) => item.logs.map((log) => ({ ...log, subject: item.subject }))).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
  return <><PageHeader eyebrow="Redactionele operaties / Maandag, 09:42" title="Hoi beste yellowlimer!" description="Ik ben de Yellowlime AI Agent, jouw slimme schrijfhulp. Geef mij een briefing, dan help ik je stap voor stap naar een sterk SEO-artikel." action={<Link href="/assignments/new" className="button button-primary" data-testid="button-create-assignment"><Plus size={16} />Opdracht aanmaken</Link>} />
    <div className="stat-grid fade-up delay-1">
      <div className="card stat-card"><div className="eyebrow">Actieve opdrachten</div><div className="stat-value" data-testid="metric-active">{counts.active}</div><div className="stat-label">In de studiowachtrij</div></div>
      <div className="card stat-card"><div className="eyebrow">Wacht op beoordeling</div><div className="stat-value" data-testid="metric-review">{counts.review}</div><div className="stat-label">Menselijke goedkeuring vereist</div></div>
      <div className="card stat-card"><div className="eyebrow">Goedgekeurd</div><div className="stat-value" data-testid="metric-approved">{counts.approved}</div><div className="stat-label">Klaar voor publicatiepoort</div></div>
      <div className="card stat-card"><div className="eyebrow">Partners</div><div className="stat-value" data-testid="metric-partners">{dbPartners.length}</div><div className="stat-label">Opgeslagen contextprofielen</div></div>
    </div>
    <div className="dashboard-grid fade-up delay-2">
      <SectionCard title="Opdrachtenwachtrij" subtitle="Het meest recente werk in elke redactionele fase"><div className="assignment-list">{data.assignments.length ? data.assignments.map((assignment) => <Link href={`/assignments/${assignment.id}/${assignment.status === 'brief_ready' ? 'brief' : assignment.status === 'in_review' || assignment.status === 'approved' || assignment.status === 'ready' ? 'review' : 'brief'}`} className="assignment-row" key={assignment.id} data-testid={`row-assignment-${assignment.id}`}><div><p className="assignment-title">{assignment.subject}</p><span className="assignment-meta">{getPartnerName(data.partners, dbPartners, assignment.partnerId)} · bijgewerkt {dateLabel(assignment.updatedAt)}</span></div><span className="assignment-meta">{assignment.pageType}</span><StatusPill status={assignment.status} /><ChevronRight size={15} color="hsl(var(--muted-foreground))" /></Link>) : <div className="empty-state"><FileText size={25} /><h3>Wachtrij is leeg</h3><p>Maak de eerste opdracht aan om een nieuwe redactionele ronde te starten.</p><Link className="button button-primary" href="/assignments/new" data-testid="button-empty-assignment">Opdracht aanmaken</Link></div>}</div></SectionCard>
      <div className="side-stack"><SectionCard title="Snelle acties" subtitle="Houd de werkstroom in beweging"><div className="quick-grid"><Link href="/assignments/new" className="quick-action" data-testid="quick-new-assignment"><div><Plus /><span>Start een opdracht<small>Maak een briefing voor een nieuw partnerverhaal</small></span></div><ArrowRight /></Link><Link href="/partners" className="quick-action" data-testid="quick-partners"><div><Users /><span>Beheer partners<small>Bekijk merkcontext</small></span></div><ArrowRight /></Link><Link href="/history" className="quick-action" data-testid="quick-history"><div><History /><span>Open activiteitengeschiedenis<small>Volg elke stap van de agent</small></span></div><ArrowRight /></Link></div></SectionCard>
        <SectionCard title="Recente activiteit" subtitle="Een korte operationele puls"><div className="activity-list">{activities.map((item) => <div className="activity-item" key={item.id}><div className="activity-marker" /><div><p><strong>{item.step}</strong> · {item.subject}</p><time>{dateTimeLabel(item.createdAt)}</time></div></div>)}</div></SectionCard></div>
    </div>
  </>;
}
