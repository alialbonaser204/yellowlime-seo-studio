import { FileText, History, RefreshCw } from 'lucide-react';
import { useListPartners, useListYellowlimers, useListArticleReviews } from '@yellowlime/api-client-react';
import { Status, dateTimeLabel, getPartnerName, useStudio } from '../lib/studio';
import { PageHeader, SectionCard } from '../components/studio-ui';

export function HistoryPage() {
  const { data } = useStudio();
  const { data: dbPartners = [] } = useListPartners();
  const { data: yellowlimers = [] } = useListYellowlimers();
  const { data: dbReviews = [], isLoading: isLoadingReviews } = useListArticleReviews();
  
  const allEvents = data.assignments.flatMap((assignment) => assignment.logs.map((log) => ({ ...log, subject: assignment.subject, assignmentId: assignment.id, partnerId: assignment.partnerId }))).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const versions = data.assignments.flatMap((assignment) => assignment.versions.map((version) => ({ ...version, subject: assignment.subject }))).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  
  return <><PageHeader eyebrow="Traceerbaarheid" title="Geschiedenis" description="Een onveranderlijk verslag van agent stappen, opgeslagen versies en statuswijzigingen in de werkruimte." /><div className="dashboard-grid"><SectionCard title="Agent stappen & statuswijzigingen" subtitle={`${allEvents.length} geregistreerde gebeurtenissen`}><div className="history-list">{allEvents.length ? allEvents.map((event) => <div className="history-item" key={event.id}><div className="history-dot" /><div><strong>{event.step}</strong><p>{getPartnerName(data.partners, dbPartners, event.partnerId)} · {event.subject} · {event.detail}</p></div><time>{dateTimeLabel(event.createdAt)}</time></div>) : <div className="empty-state"><History size={26} /><h3>Nog geen activiteit</h3><p>Werkstroom gebeurtenissen verschijnen hier naarmate opdrachten door de studio bewegen.</p></div>}</div></SectionCard><div className="side-stack"><SectionCard title="Versiegeschiedenis (Database)" subtitle="Opgeslagen artikel correcties en beoordelingen">
    {isLoadingReviews ? (
      <div style={{ textAlign: 'center', padding: 20 }}><RefreshCw size={20} className="animate-spin" style={{ margin: '0 auto' }} /></div>
    ) : dbReviews.length > 0 ? (
      <div className="history-list">
        {dbReviews.map(review => {
          const yellowlimer = yellowlimers.find(y => y.id === review.yellowlimerId);
          return (
            <div className="history-item" key={review.id}>
              <div className="history-dot" />
              <div>
                <strong>{review.originalTitle}</strong>
                <p>AI versie gegenereerd: {dateTimeLabel(review.aiVersionCreatedAt)}</p>
                <p>Versie na menselijke correctie: {dateTimeLabel(review.humanVersionCreatedAt)}</p>
                <p>Controleur: {yellowlimer?.name || 'Onbekend'}</p>
                <p>Status: {review.reviewStatus === 'approved' ? 'Goedgekeurd' : 'Afgewezen'}</p>
              </div>
            </div>
          );
        })}
      </div>
    ) : (
      <div className="empty-state"><FileText size={26} /><h3>Nog geen database versies</h3><p>Voltooi een review om deze op te slaan in de database.</p></div>
    )}
  </SectionCard><SectionCard title="Lokale conceptversies" subtitle="Tijdelijke versies in deze browser"><div className="history-list">{versions.length ? versions.map((version) => <div className="history-item" key={version.id}><div className="history-dot" /><div><strong>v{version.versionNumber} · {version.authorType === 'claude' ? 'Mock Claude' : 'Yellowlimer'}</strong><p>{version.subject} · {version.reason}</p></div><time>{dateTimeLabel(version.createdAt)}</time></div>) : <div className="empty-state"><FileText size={26} /><h3>Nog geen versies</h3><p>Genereer een artikel om het versieverslag te starten.</p></div>}</div></SectionCard></div></div></>;
}
