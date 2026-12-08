import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'wouter';
import { Check, CheckCircle2, Copy, Eye, RefreshCw, Search, TriangleAlert } from 'lucide-react';

interface ReadyArticle {
  id: number; title: string; subject: string; primaryKeyword: string; versionNumber: number;
  partnerId: number; partnerName: string; createdByName: string | null;
  approvedByName: string | null; approvedAt: string | null; words: number;
}
interface CheckedArticle {
  title: string; fullArticle: string; metaTitle: string; metaDescription: string;
  corrected: { afterVersion: { fullArticle: string; metaTitle: string; metaDescription: string } } | null;
}

const getJson = async <T,>(url: string): Promise<T> => {
  const res = await fetch(url, { credentials: 'include' });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? 'Laden mislukt.');
  return body as T;
};

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

/** The checked version (after the human check), ready to paste into the partner's website. */
async function copyChecked(id: number): Promise<void> {
  const a = await getJson<CheckedArticle>(`/api/review-queue/${id}`);
  const final = a.corrected?.afterVersion ?? a;
  const text = `Metatitel: ${final.metaTitle}\nMetabeschrijving: ${final.metaDescription}\n\n${final.fullArticle}`;
  await navigator.clipboard.writeText(text);
}

export function ReadyPage() {
  const q = useQuery({ queryKey: ['ready-articles'], queryFn: () => getJson<ReadyArticle[]>('/api/ready-articles') });
  const [partner, setPartner] = useState<string>('alle');
  const [search, setSearch] = useState('');
  const [copied, setCopied] = useState<number | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const all = q.data ?? [];
  const partners = useMemo(() => [...new Map(all.map((a) => [String(a.partnerId), a.partnerName])).entries()].sort((x, y) => x[1].localeCompare(y[1], 'nl')), [all]);
  const needle = search.trim().toLowerCase();
  const items = all.filter((a) => (partner === 'alle' || String(a.partnerId) === partner)
    && (!needle || [a.title, a.subject, a.primaryKeyword].some((v) => v?.toLowerCase().includes(needle))));

  const copy = async (id: number) => {
    setBusy(id); setError(null);
    try { await copyChecked(id); setCopied(id); setTimeout(() => setCopied((c) => (c === id ? null : c)), 2500); }
    catch (e) { setError(e instanceof Error ? e.message : 'Kopiëren mislukt.'); }
    finally { setBusy(null); }
  };

  return (
    <>
      <div className="page-header"><div><div className="eyebrow">Afgerond</div><h1>Klaar voor publicatie</h1><p>Artikelen die zijn geschreven, gecontroleerd en goedgekeurd door een Yellowlimer. Je ziet steeds de versie ná de controle.</p></div></div>
      {q.isLoading ? <div className="card empty-state"><RefreshCw size={24} className="animate-spin" /><p>Laden…</p></div>
        : q.isError ? <div className="card empty-state"><TriangleAlert size={24} /><p>{(q.error as Error).message}</p></div>
        : !all.length ? <div className="card empty-state"><CheckCircle2 size={26} /><h3>Nog niets klaar</h3><p>Zodra een artikel bij <Link href="/controle">Controle</Link> is goedgekeurd, staat het hier.</p></div>
        : (
          <>
            <div className="ready-filters">
              <label className="ready-search"><Search size={15} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Zoek op titel of zoekwoord" data-testid="input-ready-search" /></label>
              <select value={partner} onChange={(e) => setPartner(e.target.value)} data-testid="select-ready-partner" aria-label="Partner">
                <option value="alle">Alle partners ({all.length})</option>
                {partners.map(([id, name]) => <option key={id} value={id}>{name} ({all.filter((a) => String(a.partnerId) === id).length})</option>)}
              </select>
            </div>
            {error && <p className="rq-error">{error}</p>}
            {!items.length ? <div className="card empty-state"><Search size={24} /><p>Geen artikelen gevonden met deze filter.</p></div> : (
              <div className="card rq-list">
                {items.map((a) => (
                  <div key={a.id} className="rq-row ready-row" data-testid={`ready-row-${a.id}`}>
                    <div className="rq-main">
                      <strong>{a.title || a.subject}</strong>
                      <span>{a.partnerName} · {a.primaryKeyword} · {a.words} woorden · v{a.versionNumber}</span>
                    </div>
                    <div className="rq-people">
                      <span><small>Goedgekeurd door</small>{a.approvedByName ?? 'onbekend'}</span>
                      <span><small>Op</small>{day(a.approvedAt)}</span>
                    </div>
                    <div className="ready-actions">
                      <Link href={`/controle/${a.id}`} className="button button-ghost button-small" data-testid={`button-ready-open-${a.id}`}><Eye size={14} />Bekijken</Link>
                      <button type="button" className="button button-primary button-small" onClick={() => copy(a.id)} disabled={busy === a.id} data-testid={`button-ready-copy-${a.id}`}>
                        {busy === a.id ? <RefreshCw size={14} className="animate-spin" /> : copied === a.id ? <Check size={14} /> : <Copy size={14} />}{copied === a.id ? 'Gekopieerd' : 'Kopieer tekst'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
    </>
  );
}
