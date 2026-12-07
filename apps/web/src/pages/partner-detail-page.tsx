import { useEffect, useState, useRef } from 'react';
import { useLocation, useParams } from 'wouter';
import { Check, RefreshCw, Search, Sparkles, TriangleAlert } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { WebsiteArticlesSection } from '../components/website-articles';
import { SearchConsoleSection } from '../components/search-console';
import { AI_FIELDS, AiEvidence, AiFieldButton, AiPagesUsed, PROFILE_STEPS, useProfileAi } from '../components/profile-ai';
import { ProgressPanel } from '../components/progress-panel';
import { useListPartners, getListPartnersQueryKey, useListYellowlimers, useGetPartnerProfile, getGetPartnerProfileQueryKey, useAnalyzePartnerWebsite, useSavePartnerProfileReview, useApprovePartnerProfile, useRejectPartnerProfile } from '@yellowlime/api-client-react';
import { Partner, id, useStudio } from '../lib/studio';
import { PageHeader, PartnerStatusBadge, PartnerAvatar } from '../components/studio-ui';

export const PROFILE_FIELDS = [
  { key: 'companyName', label: 'Bedrijfsnaam', type: 'text' },
  { key: 'companyDescription', label: 'Bedrijfsomschrijving', type: 'textarea' },
  { key: 'products', label: 'Producten', type: 'array' },
  { key: 'services', label: 'Diensten', type: 'array' },
  { key: 'targetAudience', label: 'Doelgroep', type: 'array' },
  { key: 'toneOfVoice', label: 'Tone of Voice', type: 'array' },
  { key: 'writingStyle', label: 'Schrijfstijl', type: 'array' },
  { key: 'importantFacts', label: 'Belangrijke feiten', type: 'array' },
  { key: 'locations', label: 'Locaties', type: 'array' },
  { key: 'sourceUrls', label: 'Bron URL\'s', type: 'array' },
  { key: 'missingInformation', label: 'Ontbrekende informatie', type: 'array' },
];

export const getFieldValue = (obj: any, key: string, type: string) => {
  if (!obj || !obj[key]) return '';
  if (type === 'array' && Array.isArray(obj[key])) return obj[key].join('\n');
  return obj[key] || '';
};

export function PartnerDetailPage() {
  const { id } = useParams();
  const { data: partners = [] } = useListPartners();
  const partner = partners.find(p => String(p.id) === String(id));
  const queryClient = useQueryClient();
  const { addToast } = useStudio();
  const [_, setLocation] = useLocation();

  const isBuilding = partner?.profileStatus === 'Wordt opgebouwd';

  const { data: profile, isLoading, error } = useGetPartnerProfile(Number(id), {
    query: {
      enabled: !!id,
      queryKey: getGetPartnerProfileQueryKey(Number(id)),
      refetchInterval: (query) => {
        const queryData = query.state.data as any;
        return (partner?.profileStatus === 'Wordt opgebouwd' || queryData?.profileStatus === 'Wordt opgebouwd') ? 2000 : false;
      }
    }
  });

  const analyzeMutation = useAnalyzePartnerWebsite();
  const saveMutation = useSavePartnerProfileReview();
  const approveMutation = useApprovePartnerProfile();
  const rejectMutation = useRejectPartnerProfile();
  
  const { data: yellowlimers = [] } = useListYellowlimers();
  const [reviewerId, setReviewerId] = useState<string>('');
  const [draft, setDraft] = useState<any>(null);
  const initializedFor = useRef<number | null>(null);

  useEffect(() => {
    if (profile && initializedFor.current !== Number(id) && !isBuilding) {
      const source = profile.reviewProfile || profile.approvedProfile || profile.claudeProfile;
      if (source) {
        setDraft(source);
        initializedFor.current = Number(id);
      }
    } else if (profile === null && partner && initializedFor.current !== Number(id)) {
      // No profile yet: start with an empty form that can be filled by hand or with AI.
      setDraft({
        companyName: partner.companyName, companyDescription: null, products: [], services: [], targetAudience: [],
        toneOfVoice: [], writingStyle: [], importantFacts: [], locations: [], sourceUrls: [partner.websiteUrl], missingInformation: [],
      });
      initializedFor.current = Number(id);
    }
  }, [profile, id, isBuilding, partner]);

  const profileAi = useProfileAi(Number(id), (message) => addToast(message));
  const draftHasContent = Boolean(draft && AI_FIELDS.some((key) => key !== 'companyName' && (Array.isArray(draft[key]) ? draft[key].length : draft[key])));
  const handleGenerateAll = () => {
    if (draftHasContent && !window.confirm('Yellowlime AI Agent vult alle vakjes opnieuw in op basis van de website. Wat er nu staat wordt vervangen. Doorgaan?')) return;
    profileAi.generate('all', setDraft);
  };

  useEffect(() => {
    if (profile && profile.profileStatus !== 'Wordt opgebouwd') {
      queryClient.invalidateQueries({ queryKey: getListPartnersQueryKey() });
    }
  }, [profile?.profileStatus, queryClient]);

  const handleDraftChange = (key: string, type: string, value: string) => {
    setDraft((prev: any) => {
      if (!prev) return prev;
      // Keep empty lines while typing so a new line can be started; they are removed when saving.
      return { ...prev, [key]: type === 'array' ? value.split('\n') : value };
    });
  };

  const handleAnalyze = () => {
    analyzeMutation.mutate({ partnerId: Number(id) }, {
      onSuccess: () => {
        addToast('Website analyse gestart...');
        queryClient.invalidateQueries({ queryKey: getListPartnersQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetPartnerProfileQueryKey(Number(id)) });
      }
    });
  };

  const handleReanalyze = () => {
    if (window.confirm("Weet je zeker dat je de website opnieuw wilt analyseren? Dit kost Claude credits.")) {
      initializedFor.current = null;
      handleAnalyze();
    }
  };

  const cleanDraft = (value: any) => Object.fromEntries(Object.entries(value).map(([key, v]) => [
    key,
    Array.isArray(v) ? v.map((line: string) => line.trim()).filter(Boolean) : typeof v === 'string' ? (v.trim() || null) : v,
  ]));

  const handleSave = () => {
    if (!draft) return;
    saveMutation.mutate({ partnerId: Number(id), data: { profile: cleanDraft(draft) as any, reviewerId: Number(reviewerId) } }, {
      onSuccess: () => {
        addToast('Wijzigingen opgeslagen.');
        queryClient.invalidateQueries({ queryKey: getListPartnersQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetPartnerProfileQueryKey(Number(id)) });
      },
      onError: () => addToast('Opslaan is mislukt. Controleer de velden.'),
    });
  };

  const handleApprove = () => {
    if (!draft || !reviewerId) { addToast('Selecteer een reviewer voordat je goedkeurt.'); return; }
    approveMutation.mutate({ partnerId: Number(id), data: { profile: cleanDraft(draft) as any, reviewerId: Number(reviewerId) } }, {
      onSuccess: () => {
        addToast('Profiel goedgekeurd.');
        queryClient.invalidateQueries({ queryKey: getListPartnersQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetPartnerProfileQueryKey(Number(id)) });
      }
    });
  };

  const handleReject = () => {
    if (!draft || !reviewerId) { addToast('Selecteer een reviewer voordat je afkeurt.'); return; }
    rejectMutation.mutate({ partnerId: Number(id), data: { profile: cleanDraft(draft) as any, reviewerId: Number(reviewerId) } }, {
      onSuccess: () => {
        addToast('Profiel afgekeurd.');
        queryClient.invalidateQueries({ queryKey: getListPartnersQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetPartnerProfileQueryKey(Number(id)) });
      }
    });
  };

  if (!partner) return <div className="main-content"><div className="empty-state card"><h3>Partner niet gevonden</h3><button onClick={() => setLocation('/partners')} className="button button-primary">Terug naar partners</button></div></div>;

  const showDraft = ['Wacht op controle', 'Afgekeurd'].includes(partner.profileStatus || '');
  const showApproved = partner.profileStatus === 'Goedgekeurd';
  const notBuilt = (partner.profileStatus === 'Nog niet opgebouwd' || !partner.profileStatus) && !isBuilding;
  const showContent = (notBuilt || showDraft || showApproved || partner.profileStatus === 'Afgekeurd' || partner.profileStatus === 'Wacht op controle' || (profile && profile.claudeProfile));
  const showClaudeColumn = Boolean(profile?.claudeProfile);

  return (
    <>
 <div className="partner-detail-photo"><PartnerAvatar partner={partner} className="photo-preview photo-large" /></div>
      <PageHeader 
        eyebrow="Partner Profiel" 
        title={partner.companyName} 
        description={partner.websiteUrl} 
        action={
          <div className="flex items-center gap-3">
            <PartnerStatusBadge status={partner.profileStatus} />
            {partner.profileStatus === 'Goedgekeurd' && (
              <button className="button button-ghost" onClick={handleReanalyze} data-testid="reanalyze">Website opnieuw analyseren</button>
            )}
            {partner.profileStatus === 'Afgekeurd' && (
              <button className="button button-ghost" onClick={handleReanalyze} data-testid="reanalyze">Website opnieuw analyseren</button>
            )}
          </div>
        } 
      />

      <div className="fade-up">
        {/* Search Console works for every partner, also without a partner profile. */}
        <div style={{ marginBottom: 20 }}><SearchConsoleSection partnerId={Number(id)} /></div>
        {isBuilding && (
          <div className="empty-state card" data-testid="profile-loading" style={{ margin: '40px 0' }}>
            <RefreshCw size={28} className="animate-spin" style={{ color: 'hsl(var(--primary))' }} />
            <h3 style={{ marginTop: 15 }}>Yellowlime AI Agent onderzoekt de website van deze partner.</h3>
            <p>Dit kan even duren. De status wordt automatisch bijgewerkt.</p>
          </div>
        )}

        {partner.profileStatus === 'Analyse mislukt' && (
          <div className="empty-state card" style={{ margin: '40px 0' }}>
            <TriangleAlert size={28} color="hsl(var(--destructive))" />
            <h3 style={{ color: 'hsl(var(--destructive))', marginTop: 15 }}>Analyse mislukt</h3>
            <p>{profile?.failureMessage || (error ? "Er is een fout opgetreden bij de API." : "De website-analyse is mislukt.")}</p>
            <button className="button button-danger" onClick={handleReanalyze} data-testid="reanalyze">Website opnieuw analyseren</button>
          </div>
        )}

        {showContent && (
          <div style={{ display: 'grid', gridTemplateColumns: showClaudeColumn ? '1fr 1fr' : '1fr', gap: '20px' }}>
            {profile?.failureMessage && showDraft && (
              <div className="callout" style={{ gridColumn: '1 / -1' }} data-testid="profile-manual-fallback">
                <TriangleAlert size={16} />
                <span>{profile.failureMessage}</span>
              </div>
            )}
            {showClaudeColumn && <div className="card form-card" style={{ maxWidth: '100%', padding: 20 }} data-testid="claude-profile">
              <div className="section-title">
                <h2>{profile?.claudeProfile ? 'Door Claude gemaakt profiel' : 'Automatische analyse niet beschikbaar'}</h2>
                <p>{profile?.claudeProfile ? 'Oorspronkelijke output (alleen-lezen)' : 'Vul het profiel handmatig aan in het formulier hiernaast'}</p>
              </div>
              <div style={{ display: 'grid', gap: 14 }}>
                {PROFILE_FIELDS.map(field => (
                  <div key={`claude-${field.key}`} className="field full">
                    <label>{field.label}</label>
                    <div style={{ fontSize: 13, background: 'hsl(var(--background) / 0.5)', padding: '10px 11px', borderRadius: 7, border: '1px solid hsl(var(--border))', minHeight: field.type === 'textarea' || field.type === 'array' ? 80 : 38, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                      {profile?.claudeProfile ? getFieldValue(profile.claudeProfile, field.key, field.type) || <span className="text-muted-foreground">Geen gegevens</span> : 'Geen gegevens'}
                    </div>
                  </div>
                ))}
              </div>
            </div>}

            <div className="card form-card" style={{ maxWidth: '100%', padding: 20, position: 'relative' }} data-testid="profile-form">
              <div className="section-title">
                <div>
                  <h2>{showApproved ? "Door medewerker goedgekeurd profiel" : notBuilt ? "Partnerprofiel invullen" : "Review & Bewerken"}</h2>
                  <p>{showApproved ? "Huidige goedgekeurde versie" : "Vul zelf in, of laat Yellowlime AI Agent per vakje of alles in één keer invullen op basis van de website"}</p>
                </div>
                {!showApproved && (
                  <button
                    className="button button-primary button-small"
                    onClick={handleGenerateAll}
                    disabled={profileAi.busy !== null || isBuilding}
                    data-testid="ai-all"
                  >
                    {profileAi.busy === 'all' ? <RefreshCw size={14} className="animate-spin" /> : <Sparkles size={14} />}
                    {profileAi.busy === 'all' ? 'Yellowlime AI Agent leest de website…' : 'Alles invullen met AI'}
                  </button>
                )}
              </div>
              
              {!showApproved && (
                <div className="field full" style={{ marginBottom: 16 }}>
                  <label>Gecontroleerd door <span className="text-destructive">verplicht voor goedkeuren/afkeuren</span></label>
                  <Select value={reviewerId} onValueChange={setReviewerId}>
                    <SelectTrigger><SelectValue placeholder="Kies medewerker" /></SelectTrigger>
                    <SelectContent>
                      {yellowlimers.map(y => (
                        <SelectItem key={y.id} value={String(y.id)}>{y.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {!showApproved && profileAi.progress && (
                <div style={{ marginBottom: 14 }}>
                  <ProgressPanel
                    title="Profiel wordt opgebouwd"
                    subtitle={profileAi.progress.pagesRead !== null ? `${profileAi.progress.pagesRead} pagina’s van de website gelezen · dit kan een paar minuten duren` : 'Dit kan een paar minuten duren · laat deze pagina open'}
                    steps={PROFILE_STEPS}
                    pct={profileAi.progress.pct}
                    done={profileAi.progress.done}
                    testId="profile-progress"
                  />
                </div>
              )}
              {!showApproved && <AiPagesUsed pages={profileAi.pagesUsed} />}
              <div style={{ display: 'grid', gap: 14 }}>
                {PROFILE_FIELDS.map(field => (
                  <div key={`draft-${field.key}`} className="field full">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <label>{field.label}{field.type === 'array' && !showApproved && <span className="text-muted-foreground" style={{ fontWeight: 400 }}> · één per regel</span>}</label>
                      {!showApproved && (AI_FIELDS as string[]).includes(field.key) && (
                        <AiFieldButton
                          busy={profileAi.busy === field.key}
                          disabled={profileAi.busy !== null || !draft}
                          onClick={() => profileAi.generate([field.key as (typeof AI_FIELDS)[number]], setDraft)}
                        />
                      )}
                    </div>
                    {showApproved ? (
                       <div data-testid="approved-profile" style={{ fontSize: 13, background: 'hsl(var(--background) / 0.5)', padding: '10px 11px', borderRadius: 7, border: '1px solid hsl(var(--border))', minHeight: field.type === 'textarea' || field.type === 'array' ? 80 : 38, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                         {profile?.approvedProfile ? getFieldValue(profile.approvedProfile, field.key, field.type) || <span className="text-muted-foreground">Geen gegevens</span> : 'Geen gegevens'}
                       </div>
                    ) : (
                      field.type === 'textarea' || field.type === 'array' ? (
                        <textarea 
                          className="textarea" 
                          value={draft ? getFieldValue(draft, field.key, field.type) : ''} 
                          onChange={e => handleDraftChange(field.key, field.type, e.target.value)} 
                        />
                      ) : (
                        <input 
                          className="input" 
                          value={draft ? getFieldValue(draft, field.key, field.type) : ''} 
                          onChange={e => handleDraftChange(field.key, field.type, e.target.value)} 
                        />
                      )
                    )}
                    {!showApproved && <AiEvidence info={profileAi.info[field.key]} />}
                  </div>
                ))}
              </div>

              {!showApproved && draft && (
                <div className="form-actions" style={{ position: 'sticky', bottom: -20, background: 'hsl(var(--card))', padding: '15px 20px', borderTop: '1px solid hsl(var(--border))', margin: '20px -20px -20px', borderRadius: '0 0 11px 11px', zIndex: 5 }}>
                  <button className="button button-ghost" onClick={handleSave} disabled={!reviewerId || saveMutation.isPending}>Wijzigingen opslaan</button>
                  <button className="button button-danger" onClick={handleReject} disabled={!reviewerId || rejectMutation.isPending} data-testid="reject">Profiel afkeuren</button>
                  <button className="button button-primary" onClick={handleApprove} disabled={!reviewerId || approveMutation.isPending} data-testid="approve"><Check size={16} /> Profiel goedkeuren</button>
                </div>
              )}
            </div>
          </div>
        )}
        <WebsiteArticlesSection partnerId={Number(id)} />
      </div>
    </>
  );
}
