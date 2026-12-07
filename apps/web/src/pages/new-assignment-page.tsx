import { useEffect, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { ArrowRight, Check, FileEdit, RefreshCw, Search, TriangleAlert, Users } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { TopicCheckCard, useTopicCheck } from '../components/website-articles';
import { TopicWizard } from '../components/topic-wizard';
import { useListPartners, useCreateBriefing, getListBriefingsQueryKey, useListYellowlimers } from '@yellowlime/api-client-react';
import { Partner, Assignment, now, id, useStudio } from '../lib/studio';
import { InlineAvatar, PageHeader } from '../components/studio-ui';

export function NewAssignmentPage() {
  const { addAssignment, addToast } = useStudio();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const createBriefing = useCreateBriefing();
  const { data: dbPartners = [], isLoading, isError } = useListPartners();
  const { data: yellowlimers = [], isLoading: isLoadingYellowlimers } = useListYellowlimers();
  const activeYellowlimers = yellowlimers.filter(y => y.active);
  
  const [form, setForm] = useState({ partnerId: '', reviewerId: '', subject: '', contentGoal: '' });
  // The topic fields only appear once someone picks a door: an own topic or a suggestion.
  const [topicDecided, setTopicDecided] = useState(false);
  useEffect(() => { setTopicDecided(false); }, [form.partnerId]);
  const showTopicFields = Boolean(form.partnerId) && (topicDecided || form.subject.trim() !== '');
  const [errors, setErrors] = useState({ partnerId: '', reviewerId: '', subject: '', contentGoal: '' });

  const change = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const topicCheck = useTopicCheck();
  const topicResult = form.partnerId && form.subject.trim().length >= 3 ? topicCheck.resultFor(form.partnerId, form.subject) : null;
  const runTopicCheck = () => topicCheck.run(form.partnerId, form.subject, form.contentGoal);
  
  useEffect(() => {
    if (dbPartners.length > 0 && !form.partnerId) {
      setForm(f => ({ ...f, partnerId: String(dbPartners[0].id) }));
    }
    if (activeYellowlimers.length > 0 && !form.reviewerId) {
      setForm(f => ({ ...f, reviewerId: String(activeYellowlimers[0].id) }));
    }
  }, [dbPartners, activeYellowlimers, form.partnerId, form.reviewerId]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const newErrors = { partnerId: '', reviewerId: '', subject: '', contentGoal: '' };
    let isValid = true;
    
    if (!form.partnerId) { newErrors.partnerId = 'Partner is verplicht.'; isValid = false; }
    if (!form.reviewerId) { newErrors.reviewerId = 'Controleur is verplicht.'; isValid = false; }
    if (!form.subject.trim()) { newErrors.subject = 'Onderwerp van het artikel is verplicht.'; isValid = false; }
    if (!form.contentGoal.trim()) { newErrors.contentGoal = 'Contentdoel is verplicht.'; isValid = false; }
    
    setErrors(newErrors);
    if (!isValid) return;

    // Check the topic against the partner's published articles first.
    let check = topicResult;
    if (!check && form.subject.trim().length >= 3) {
      check = await runTopicCheck();
      if (check && (check.verdict === 'related' || check.verdict === 'duplicate')) {
        addToast('Yellowlime AI Agent vond overlap met bestaande artikelen. Bekijk het resultaat en klik opnieuw om door te gaan.');
        return;
      }
    }
    if (check?.verdict === 'duplicate' && !topicCheck.acknowledged) {
      setErrors((current) => ({ ...current, subject: 'Dit onderwerp staat al op de website. Kies een andere invalshoek of bevestig dat je toch wilt doorgaan.' }));
      return;
    }

    createBriefing.mutate({
      data: {
        partnerId: Number(form.partnerId),
        reviewerId: Number(form.reviewerId),
        subject: form.subject,
        contentGoal: form.contentGoal
      }
    }, {
      onSuccess: (briefing) => {
        const assignment: Assignment = {
          id: `assignment-${briefing.id}`, 
          partnerId: String(briefing.partnerId),
          reviewerId: Number(form.reviewerId),
          subject: briefing.subject,
          contentGoal: briefing.contentGoal,
          targetAudience: '',
          pageType: 'Artikel',
          instructions: '',
          status: 'draft',
          createdAt: now(),
          updatedAt: now(),
          versions: [],
          checks: [],
          logs: [
            { id: `log-s-${Date.now()}`, step: 'SEO onderzoek bezig', status: 'current', detail: 'De SEO agent zoekt naar zoekwoorden en concurrenten.', createdAt: now() },
            { id: id('log'), step: 'Briefing aangemaakt', status: 'complete', detail: 'De lokale context is ingesteld.', createdAt: now() }
          ],
          briefingDbId: briefing.id,
          seoResearchStatus: 'pending'
        };
        addAssignment(assignment);
        queryClient.invalidateQueries({ queryKey: getListBriefingsQueryKey() });
        addToast('Opdracht aangemaakt. Klaar voor de SEO-briefing.');
        setLocation(`/assignments/${assignment.id}/brief`);
      },
      onError: () => {
        addToast('Er is een fout opgetreden bij het aanmaken van de briefing.');
      }
    });
  };

  if (isLoading) {
    return (
      <>
        <PageHeader eyebrow="Nieuwe werkstroom" title="Brief een verhaal" description="Geef de redactionele agent een duidelijke opdracht." />
        <div className="empty-state card">
          <RefreshCw size={28} className="animate-spin" />
          <h3>Partners laden...</h3>
        </div>
      </>
    );
  }

  if (isError) {
    return (
      <>
        <PageHeader eyebrow="Nieuwe werkstroom" title="Brief een verhaal" description="Geef de redactionele agent een duidelijke opdracht." />
        <div className="empty-state card">
          <TriangleAlert size={28} color="hsl(var(--destructive))" />
          <h3>Fout bij laden partners</h3>
        </div>
      </>
    );
  }

  if (dbPartners.length === 0) {
    return (
      <>
        <PageHeader eyebrow="Nieuwe werkstroom" title="Brief een verhaal" description="Geef de redactionele agent een duidelijke opdracht." />
        <div className="empty-state card">
          <Users size={28} />
          <h3>Geen partners gevonden</h3>
          <p data-testid="error-no-partners">Voeg eerst een partner toe voordat je een briefing maakt.</p>
          <Link href="/partners" className="button button-primary" style={{ marginTop: 17 }}>Naar partners</Link>
        </div>
      </>
    );
  }

  if (activeYellowlimers.length === 0 && !isLoadingYellowlimers) {
    return (
      <>
        <PageHeader eyebrow="Nieuwe werkstroom" title="Brief een verhaal" description="Geef de redactionele agent een duidelijke opdracht." />
        <div className="empty-state card">
          <Users size={28} />
          <h3>Geen controleurs beschikbaar</h3>
          <p data-testid="error-no-yellowlimers">Voeg eerst een Yellowlimer toe voordat je een briefing maakt.</p>
          <Link href="/yellowlimers" className="button button-primary" style={{ marginTop: 17 }}>Naar Yellowlimers</Link>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader eyebrow="Nieuwe werkstroom" title="Brief een verhaal" description="Geef de redactionele agent een duidelijke opdracht. Partnercontext blijft beschikbaar, maar wordt nooit per ongeluk in de briefing gemengd." />
      <div className="progress-rail">
        <div className="progress-step current"><span className="progress-node">01</span><span className="progress-label">Opdracht</span></div><div className="progress-line" />
        <div className="progress-step"><span className="progress-node">02</span><span className="progress-label">SEO-briefing</span></div><div className="progress-line" />
        <div className="progress-step"><span className="progress-node">03</span><span className="progress-label">Artikel</span></div><div className="progress-line" />
        <div className="progress-step"><span className="progress-node">04</span><span className="progress-label">Menselijke beoordeling</span></div>
      </div>
      <form className="card form-card" onSubmit={submit}>
        <div className="section-title">
          <div>
            <h2>Opdrachtdetails</h2>
            <p>Specifieke input zorgt voor een meer verantwoorde eerste versie.</p>
          </div>
          <FileEdit size={20} color="hsl(var(--primary))" />
        </div>
        <div className="form-grid">
          <div className="field full">
            <label htmlFor="partner">Partner <span style={{ color: 'hsl(var(--destructive))' }}>verplicht</span></label>
            <select id="partner" className="select" value={form.partnerId} onChange={(event) => change('partnerId', event.target.value)} data-testid="select-assignment-partner">
              <option value="" disabled>Selecteer een partner</option>
              {dbPartners.map((partner) => <option key={partner.id} value={partner.id}>{partner.companyName}</option>)}
            </select>
            {errors.partnerId && <span className="text-destructive text-xs" style={{ color: 'hsl(var(--destructive))', fontSize: '11px' }} data-testid="error-assignment-partner">{errors.partnerId}</span>}
          </div>
          
          <div className="field full">
            <label htmlFor="reviewer">Controleur <span style={{ color: 'hsl(var(--destructive))' }}>verplicht</span></label>
            <Select value={form.reviewerId} onValueChange={(val) => change('reviewerId', val)}>
              <SelectTrigger id="reviewer" className="select" data-testid="select-assignment-reviewer" style={{ height: 'auto', minHeight: 39 }}>
                <SelectValue placeholder="Selecteer een controleur" />
              </SelectTrigger>
              <SelectContent>
                {activeYellowlimers.map((yellowlimer) => (
                  <SelectItem key={yellowlimer.id} value={String(yellowlimer.id)}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <InlineAvatar type={yellowlimer.avatarType} value={yellowlimer.avatarValue} />
                      {yellowlimer.name}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.reviewerId && <span className="text-destructive text-xs" style={{ color: 'hsl(var(--destructive))', fontSize: '11px' }} data-testid="error-assignment-reviewer">{errors.reviewerId}</span>}
          </div>

          <div className="field full">
            <TopicWizard
              partnerId={form.partnerId}
              onChoose={(subject, contentGoal) => {
                setForm((current) => ({ ...current, subject, contentGoal }));
                setErrors((current) => ({ ...current, subject: '', contentGoal: '' }));
              }}
              onDecide={() => setTopicDecided(true)}
            />
            {!form.partnerId && <p className="text-muted-foreground" style={{ fontSize: 12, margin: 0 }} data-testid="hint-choose-partner">Kies eerst een partner. Daarna kies je een eigen onderwerp of laat je de AI Agent voorstellen doen.</p>}
          </div>

          {showTopicFields && (<>
          <div className="field full">
            <label htmlFor="subject">Onderwerp van het artikel <span style={{ color: 'hsl(var(--destructive))' }}>verplicht</span></label>
            <input id="subject" className="input" value={form.subject} onChange={(event) => change('subject', event.target.value)} placeholder="bijv. Hoe kies je alledaagse schoenen die lang meegaan" data-testid="input-assignment-subject" />
            {errors.subject && <span className="text-destructive text-xs" style={{ color: 'hsl(var(--destructive))', fontSize: '11px' }} data-testid="error-assignment-subject">{errors.subject}</span>}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4 }}>
              <button
                type="button"
                className="button button-ghost button-small"
                onClick={() => { void runTopicCheck(); }}
                disabled={!form.partnerId || form.subject.trim().length < 3 || topicCheck.isChecking}
                data-testid="check-topic"
              >
                {topicCheck.isChecking ? <RefreshCw size={14} className="animate-spin" /> : <Search size={14} />}
                {topicCheck.isChecking ? 'Yellowlime AI Agent vergelijkt met de website…' : 'Controleer of dit onderwerp al bestaat'}
              </button>
              {topicCheck.failed && !topicCheck.isChecking && <span style={{ fontSize: 11, color: 'hsl(var(--muted-foreground))' }}>De controle lukte niet. Je kunt gewoon doorgaan.</span>}
            </div>
            {topicResult && (
              <TopicCheckCard
                result={topicResult}
                partnerId={Number(form.partnerId)}
                acknowledged={topicCheck.acknowledged}
                onAcknowledge={topicCheck.setAcknowledged}
                onUseAlternative={(subject) => { change('subject', subject); setErrors((current) => ({ ...current, subject: '' })); }}
              />
            )}
          </div>
          <div className="field full">
            <label htmlFor="goal">Contentdoel <span style={{ color: 'hsl(var(--destructive))' }}>verplicht</span></label>
            <textarea id="goal" className="textarea" value={form.contentGoal} onChange={(event) => change('contentGoal', event.target.value)} placeholder="Wat moet de lezer begrijpen of doen na het lezen?" data-testid="input-assignment-goal" />
            {errors.contentGoal && <span className="text-destructive text-xs" style={{ color: 'hsl(var(--destructive))', fontSize: '11px' }} data-testid="error-assignment-goal">{errors.contentGoal}</span>}
          </div>
          </>)}
        </div>
        {showTopicFields && <div className="form-actions">
          <Link href="/" className="button button-ghost" data-testid="button-cancel-assignment">Annuleren</Link>
          <button type="submit" className="button button-primary" data-testid="button-submit-assignment" disabled={createBriefing.isPending || topicCheck.isChecking}>
            {createBriefing.isPending ? 'Bezig met aanmaken...' : topicCheck.isChecking ? 'Yellowlime AI Agent controleert het onderwerp…' : <><ArrowRight size={15} /> Briefing aanmaken</>}
          </button>
        </div>}
      </form>
    </>
  );
}
