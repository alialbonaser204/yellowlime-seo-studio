import { useState } from 'react';
import { Link } from 'wouter';
import { Check, FileEdit, Plus, RefreshCw, Search, Trash2, TriangleAlert, Users, X } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { SquareCropper } from '../components/square-cropper';
import { useImageUpload } from '../hooks/use-image-upload';
import { useListPartners, useCreatePartner, getListPartnersQueryKey, useUpdatePartner, useRemovePartner } from '@yellowlime/api-client-react';
import { Partner, id, useStudio } from '../lib/studio';
import { PageHeader, PartnerStatusBadge, PartnerAvatar } from '../components/studio-ui';

export function PartnerModal({ onClose, partner }: { onClose: () => void; partner?: { id: number; companyName: string; websiteUrl: string; logoPath?: string | null } }) {
  const { addToast } = useStudio();
  const queryClient = useQueryClient();
  const createPartner = useCreatePartner();
  const updatePartner = useUpdatePartner();
  
  const [form, setForm] = useState({ companyName: partner?.companyName ?? '', websiteUrl: partner?.websiteUrl ?? '' });
  const [errors, setErrors] = useState({ companyName: '', websiteUrl: '' });
  const [logoPath, setLogoPath] = useState<string | null>(partner?.logoPath ?? null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const { upload, isUploading, error: uploadError } = useImageUpload();
  const pickPhoto = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.type && !file.type.startsWith('image/')) { addToast('Kies een afbeelding (bijv. JPG of PNG).'); return; }
    setCropFile(file);
  };
  const saveCrop = async (cropped: File) => {
    setCropFile(null);
    const objectPath = await upload(cropped);
    if (objectPath) setLogoPath(objectPath);
  };

  const validateUrl = (url: string) => {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const newErrors = { companyName: '', websiteUrl: '' };
    let isValid = true;
    
    if (!form.companyName.trim()) { newErrors.companyName = 'Partnernaam is verplicht.'; isValid = false; }
    if (!form.websiteUrl.trim()) { newErrors.websiteUrl = 'Website URL is verplicht.'; isValid = false; } 
    else if (!validateUrl(form.websiteUrl)) { newErrors.websiteUrl = 'Voer een geldige absolute URL in (bijv. https://voorbeeld.nl).'; isValid = false; }
    
    setErrors(newErrors);
    if (!isValid) return;

    if (partner) {
      updatePartner.mutate({ partnerId: partner.id, data: { companyName: form.companyName, websiteUrl: form.websiteUrl, logoPath } }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListPartnersQueryKey() });
          addToast('Partner is bijgewerkt.');
          onClose();
        },
        onError: () => addToast('Er is een fout opgetreden bij het bijwerken van de partner.'),
      });
      return;
    }
    createPartner.mutate({ data: { companyName: form.companyName, websiteUrl: form.websiteUrl, logoPath } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListPartnersQueryKey() });
        addToast('Partner is succesvol toegevoegd.');
        onClose();
      },
      onError: () => {
        addToast('Er is een fout opgetreden bij het toevoegen van de partner.');
      }
    });
  };
  const pending = createPartner.isPending || updatePartner.isPending || isUploading;

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) onClose(); }}>
      <form className="modal" onSubmit={submit} style={{ maxWidth: 500 }}>
        <div className="modal-header">
          <div>
            <div className="eyebrow">Partner context</div>
            <h2>{partner ? 'Partner bewerken' : 'Partner toevoegen'}</h2>
            <p>Deze context blijft gescheiden van de artikelwerkstroom en informeert elke briefing.</p>
          </div>
          <button type="button" className="icon-button" onClick={onClose} data-testid="button-close-partner-modal"><X /></button>
        </div>
        <div className="form-grid" style={{ gridTemplateColumns: '1fr' }}>
          <div className="field full">
            <label htmlFor="companyName">Partnernaam <span style={{ color: 'hsl(var(--destructive))' }}>verplicht</span></label>
            <input id="companyName" className="input" value={form.companyName} placeholder="Bijv. Northstar Footwear" onChange={(event) => setForm(current => ({ ...current, companyName: event.target.value }))} data-testid="input-partner-companyName" />
            {errors.companyName && <span className="text-destructive text-xs" style={{ color: 'hsl(var(--destructive))', fontSize: '11px' }} data-testid="error-partner-companyName">{errors.companyName}</span>}
          </div>
          <div className="field full">
            <label htmlFor="websiteUrl">Website URL <span style={{ color: 'hsl(var(--destructive))' }}>verplicht</span></label>
            <input id="websiteUrl" className="input" value={form.websiteUrl} placeholder="https://northstarfootwear.co" onChange={(event) => setForm(current => ({ ...current, websiteUrl: event.target.value }))} data-testid="input-partner-websiteUrl" />
            {errors.websiteUrl && <span className="text-destructive text-xs" style={{ color: 'hsl(var(--destructive))', fontSize: '11px' }} data-testid="error-partner-websiteUrl">{errors.websiteUrl}</span>}
          </div>
          <div className="field full">
            <label>Profielfoto <span>optioneel · wordt vierkant bijgesneden</span></label>
            {cropFile
              ? <SquareCropper file={cropFile} onCancel={() => setCropFile(null)} onDone={saveCrop} />
              : <div className="photo-field">
                  <PartnerAvatar partner={{ companyName: form.companyName || 'P', logoPath }} className="photo-preview" />
                  <div className="photo-actions">
                    <label className="button button-ghost button-small" style={{ cursor: 'pointer' }}>
                      {isUploading ? 'Bezig met uploaden...' : logoPath ? 'Andere foto kiezen' : 'Foto kiezen'}
                      <input type="file" accept="image/*" onChange={pickPhoto} disabled={isUploading} style={{ display: 'none' }} data-testid="input-partner-photo" />
                    </label>
                    {logoPath && <button type="button" className="button button-ghost button-small" onClick={() => setLogoPath(null)} data-testid="button-remove-photo">Verwijderen</button>}
                  </div>
                </div>}
            {uploadError && <span style={{ color: 'hsl(var(--destructive))', fontSize: '11px' }}>{uploadError}</span>}
          </div>
        </div>
        <div className="form-actions">
          <button type="button" className="button button-ghost" onClick={onClose} data-testid="button-cancel-partner">Annuleren</button>
          <button type="submit" className="button button-primary" data-testid="button-save-partner" disabled={pending}>
            {pending ? 'Bezig met opslaan...' : <><Check size={15} /> {partner ? 'Opslaan' : 'Partner toevoegen'}</>}
          </button>
        </div>
      </form>
    </div>
  );
}


export function PartnersPage() {
  const { data: dbPartners = [], isLoading, isError } = useListPartners();
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const queryClient = useQueryClient();
  const removeMutation = useRemovePartner();
  const { addToast, deletePartner } = useStudio();
  
  const partners = dbPartners.filter((partner) => partner.companyName.toLowerCase().includes(search.toLowerCase()));

  const handleRemove = (partner: { id: number; companyName: string }) => {
    const sure = window.confirm(
      `Weet je zeker dat je ${partner.companyName} wilt verwijderen?\n\n` +
      'Hiermee verwijder je ook het partnerprofiel, alle briefings, artikelen en reviews en de gescande website-artikelen van deze partner. Dit kan niet ongedaan worden gemaakt.',
    );
    if (!sure) return;
    removeMutation.mutate({ partnerId: partner.id }, {
      onSuccess: (result) => {
        deletePartner(String(partner.id));
        queryClient.invalidateQueries({ queryKey: getListPartnersQueryKey() });
        const parts = [
          result.removed.briefings && `${result.removed.briefings} briefing(s)`,
          result.removed.articles && `${result.removed.articles} artikel(en)`,
          result.removed.websiteArticles && `${result.removed.websiteArticles} website-artikel(en)`,
        ].filter(Boolean);
        addToast(`${partner.companyName} is verwijderd${parts.length ? `, samen met ${parts.join(', ')}` : ''}.`);
      },
      onError: () => addToast('Fout bij verwijderen van de partner.'),
    });
  };

  return (
    <>
      <PageHeader eyebrow="Contextbibliotheek" title="Partners" description="Houd de feiten, taal en richtlijnen van elk merk zichtbaar — en gescheiden — voordat enige AI-stap begint." action={<button className="button button-primary" onClick={() => setAdding(true)} data-testid="button-add-partner"><Plus size={16} />Partner toevoegen</button>} />
      
      <div className="card" style={{ padding: '11px 13px', marginBottom: 17, display: 'flex', alignItems: 'center', gap: 9, maxWidth: 420 }}>
        <Search size={15} color="hsl(var(--muted-foreground))" />
        <input className="input" style={{ border: 0, padding: 0, background: 'transparent' }} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Zoek partnerprofielen" data-testid="input-search-partners" />
      </div>
      
      {isLoading ? (
        <div className="empty-state card">
          <RefreshCw size={28} className="animate-spin" />
          <h3>Partners laden...</h3>
        </div>
      ) : isError ? (
        <div className="empty-state card">
          <TriangleAlert size={28} color="hsl(var(--destructive))" />
          <h3>Fout bij laden</h3>
          <p>Kan partners niet ophalen.</p>
        </div>
      ) : partners.length ? (
        <div className="partner-grid">
          {partners.map((partner) => (
            <article className="card partner-card" key={partner.id} data-testid={`card-partner-${partner.id}`} style={{ display: 'flex', flexDirection: 'column' }}>
              <Link href={`/partners/${partner.id}`} style={{ color: 'inherit', textDecoration: 'none', display: 'block' }} data-testid={`link-partner-${partner.id}`}>
                <div className="partner-top">
                  <PartnerAvatar partner={partner} />
                  <PartnerStatusBadge status={partner.profileStatus} />
                </div>
                <h3>{partner.companyName || 'Naamloze partner'}</h3>
              </Link>
              <div className="card-foot" style={{ marginTop: 'auto', paddingTop: 17, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderTop: '1px solid hsl(var(--border))' }}>
                <span className="link-muted" style={{ wordBreak: 'break-all' }}>{partner.websiteUrl || 'Geen URL'}</span>
                <div style={{ display: 'flex', gap: 8, flex: '0 0 auto' }}>
                  <button type="button" className="icon-button" onClick={() => setEditingId(partner.id)} data-testid={`button-edit-partner-${partner.id}`} title="Bewerken"><FileEdit size={14} /></button>
                  <button type="button" className="icon-button" style={{ color: 'hsl(var(--destructive))' }} onClick={() => handleRemove(partner)} data-testid={`button-remove-partner-${partner.id}`} disabled={removeMutation.isPending} title="Verwijderen"><Trash2 size={14} /></button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-state card">
          <Users size={28} />
          <h3>Geen partnerprofielen</h3>
          <p>Partnercontext is de eerste bron van waarheid. Voeg een profiel toe voordat je een inhoudsopdracht aanmaakt.</p>
          <button className="button button-primary" onClick={() => setAdding(true)} data-testid="button-empty-partner">Partner toevoegen</button>
        </div>
      )}
      
      {adding && <PartnerModal onClose={() => setAdding(false)} />}
      {editingId !== null && <PartnerModal partner={dbPartners.find((p) => p.id === editingId)} onClose={() => setEditingId(null)} />}
    </>
  );
}
