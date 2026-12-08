import { useEffect, useState } from 'react';
import brandMark from '../assets/yellowlime-mark.png';
import brandWordmark from '../assets/yellowlime-wordmark.png';
import type { ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import { AlertCircle, ArrowLeft, BarChart3, Check, CheckCircle2, ClipboardCheck, History, Home, LayoutDashboard, Menu, Plus, Search, Users, X } from 'lucide-react';
import { GoogleAccountMenu } from './search-console';
import { LogOut, Moon, Sun } from 'lucide-react';
import { useTheme } from '../lib/theme';
import { useAuth } from './auth-gate';
import { AvatarIcon } from './avatar-icon';
import { useReviewCount } from '../pages/review-queue-page';
import { Status, Assignment, id } from '../lib/studio';

export const failedInlineAvatarImages = new Set<string>();

export function InlineAvatar({ type, value }: { type: string, value: string }) {
  const [imageFailed, setImageFailed] = useState(() => failedInlineAvatarImages.has(value));
  if (type === 'image' && !imageFailed) return <img src={`/api/storage${value}`} alt="" onError={() => { failedInlineAvatarImages.add(value); setImageFailed(true); }} style={{ width: 18, height: 18, borderRadius: 4, objectFit: 'cover' }} />;
  return <AvatarIcon value={value} size={18} />;
}

export function Shell({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();
  useEffect(() => { if (!open) return; const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); }; window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey); }, [open]);
  const reviewCount = useReviewCount();
  const theme = useTheme();
  const nav = [{ href: '/', label: 'Home', icon: Home }, { href: '/overzicht', label: 'Overzicht', icon: LayoutDashboard }, { href: '/partners', label: 'Partners', icon: Users }, { href: '/semrush', label: 'Semrush', icon: BarChart3 }, { href: '/search-console', label: 'Search Console', icon: Search }, { href: '/yellowlimers', label: 'Beheer Yellowlimers', icon: Users }, { href: '/history', label: 'Geschiedenis', icon: History }];
  const title = location === '/' ? 'Home' : location === '/overzicht' ? 'Overzicht' : location.startsWith('/partners') ? 'Partners' : location.startsWith('/semrush') ? 'Semrush' : location.startsWith('/search-console') ? 'Search Console' : location.startsWith('/yellowlimers') ? 'Beheer Yellowlimers' : location.startsWith('/history') ? 'Geschiedenis' : location.includes('/brief') ? 'SEO-briefing' : location.includes('/article') ? 'Gegenereerd artikel' : location.includes('/review') ? 'Menselijke beoordeling' : location.startsWith('/optimaliseren') ? 'Optimaliseren' : location.startsWith('/controle') ? 'Controle' : location.startsWith('/klaar') ? 'Klaar voor publicatie' : location.startsWith('/artikel-voorbeeld') ? 'Conceptpagina' : 'Nieuw artikel';
  return <div className={`app-shell ${open ? 'menu-open' : ''}`}>
    <button type="button" className="menu-tab" onClick={() => setOpen(true)} aria-expanded={open} aria-controls="app-menu" data-testid="button-menu-tab"><i aria-hidden="true" /><span>Menu</span>{reviewCount > 0 && <b className="notify-dot menu-tab-dot" aria-label={`${reviewCount} wachten op controle`} />}</button>
    {open && <div className="menu-backdrop" onClick={() => setOpen(false)} aria-hidden="true" />}
    <aside id="app-menu" className={`sidebar ${open ? 'open' : ''}`}>
      <button type="button" className="menu-close" onClick={() => setOpen(false)} aria-label="Menu sluiten" data-testid="button-menu-close"><X size={18} /></button>
      <div className="brand"><div className="brand-lockup" role="img" aria-label="Yellowlime AI Agent"><img src={brandMark} alt="" className="brand-mark" /><div className="brand-words"><img src={brandWordmark} alt="" className="brand-wordmark" /><span className="brand-ai">AI Agent</span></div></div></div>
      <div className="side-nav" style={{ marginTop: 14 }}><Link href="/assignments/new" className={`side-link side-link-new ${location === '/assignments/new' ? 'active' : ''}`} data-testid="link-new-assignment" onClick={() => setOpen(false)}><Plus /><span>Nieuw artikel</span></Link></div>
      <div className="side-nav" style={{ marginTop: 10 }}>
        <Link href="/controle" className={`side-link side-review ${location.startsWith('/controle') ? 'active' : ''}`} data-testid="link-review-queue" onClick={() => setOpen(false)}>
          <ClipboardCheck />
          <span className="side-review-text"><span>Controle</span><small>{reviewCount === 0 ? 'niets te controleren' : `${reviewCount} ${reviewCount === 1 ? 'artikel wacht' : 'artikelen wachten'} op controle`}</small></span>
          {reviewCount > 0 && <i className="notify-dot" aria-label={`${reviewCount} wachten op controle`} />}
        </Link>
        <Link href="/klaar" className={`side-link ${location.startsWith('/klaar') ? 'active' : ''}`} data-testid="link-ready" onClick={() => setOpen(false)}><CheckCircle2 /><span>Klaar voor publicatie</span></Link>
      </div>
      <nav className="side-nav" style={{ marginTop: 10 }}>{nav.map(({ href, label, icon: Icon }) => <Link key={href} href={href} className={`side-link ${location === href ? 'active' : ''}`} data-testid={`link-nav-${label.toLowerCase()}`} onClick={() => setOpen(false)}><Icon /><span>{label}</span></Link>)}</nav>
      <div className="side-user"><span><strong>{user.name}</strong><small>{user.email}</small></span><GoogleAccountMenu /><div className="theme-switch" role="radiogroup" aria-label="Weergave">{(['licht', 'donker'] as const).map((c) => <button key={c} type="button" role="radio" aria-checked={theme.choice === c} className={theme.choice === c ? 'on' : ''} onClick={() => theme.set(c)}>{c === 'licht' ? <Sun size={13} /> : <Moon size={13} />}{c === 'licht' ? 'Licht' : 'Donker'}</button>)}</div><button type="button" className="side-link" onClick={() => { setOpen(false); void logout(); }} data-testid="button-logout"><LogOut /><span>Uitloggen</span></button></div>
    </aside>
    <div className="main"><header className="topbar"><button className="mobile-menu" onClick={() => setOpen((value) => !value)} data-testid="button-mobile-menu"><Menu size={20} /></button>{location === '/' ? <div className="breadcrumb" aria-hidden="true" /> : <div className="breadcrumb"><strong>{title}</strong></div>}<div className="top-actions"><button type="button" className="theme-toggle" onClick={theme.toggle} aria-label={theme.dark ? 'Lichte modus aanzetten' : 'Donkere modus aanzetten'} title={theme.dark ? 'Lichte modus' : 'Donkere modus'} data-testid="button-theme-toggle">{theme.dark ? <Sun size={17} /> : <Moon size={17} />}</button><span className="eyebrow" style={{ color: 'hsl(var(--muted-foreground))' }} data-testid="text-user">{user.name}</span><Link href="/assignments/new" className="button button-primary button-small" data-testid="button-top-new"><Plus size={14} /><span>Nieuw artikel</span></Link></div></header><main className="main-content">{children}</main></div>
  </div>;
}

export function PageHeader({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  return <div className="page-header fade-up"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action}</div>;
}


export function PartnerStatusBadge({ status }: { status?: string }) {
  if (!status || status === 'Nog niet opgebouwd') return <span className="status-pill" data-testid="profile-status" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}><i className="status-dot" style={{ background: 'currentColor' }} />Nog niet opgebouwd</span>;
  if (status === 'Wordt opgebouwd') return <span className="status-pill status-draft" data-testid="profile-status"><i className="status-dot" />Wordt opgebouwd</span>;
  if (status === 'Wacht op controle') return <span className="status-pill status-review" data-testid="profile-status"><i className="status-dot" />Wacht op controle</span>;
  if (status === 'Goedgekeurd') return <span className="status-pill status-approved" data-testid="profile-status"><i className="status-dot" />Goedgekeurd</span>;
  if (status === 'Afgekeurd') return <span className="status-pill status-rejected" data-testid="profile-status"><i className="status-dot" />Afgekeurd</span>;
  if (status === 'Analyse mislukt') return <span className="status-pill status-rejected" data-testid="profile-status" style={{ background: 'hsl(var(--destructive) / 0.1)', color: 'hsl(var(--destructive))' }}><i className="status-dot" style={{ background: 'currentColor' }} />Analyse mislukt</span>;
  return null;
}

export function StatusPill({ status }: { status: Status }) {
  const labels: Record<Status, string> = { draft: 'Concept', brief_ready: 'Briefing klaar', in_review: 'In beoordeling', approved: 'Goedgekeurd', rejected: 'Aanpassingen nodig', ready: 'Klaar voor publicatie' };
  return <span className={`status-pill status-${status === 'brief_ready' ? 'brief' : status}`} data-testid={`status-${status}`}><i className="status-dot" />{labels[status]}</span>;
}

export function SectionCard({ title, subtitle, children, className = '' }: { title: string; subtitle?: string; children: ReactNode; className?: string }) {
  return <section className={`card section-card ${className}`}><div className="section-title"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div></div>{children}</section>;
}

/** The partner's square profile picture, or the first letter of the name. */
export function PartnerAvatar({ partner, className = 'partner-symbol' }: { partner: { companyName: string; logoPath?: string | null }; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (partner.logoPath && !failed) return <img src={`/api/storage${partner.logoPath}`} alt="" className={`${className} partner-photo`} onError={() => setFailed(true)} />;
  return <div className={className}>{partner.companyName.trim().slice(0, 1).toUpperCase() || 'P'}</div>;
}

export function WorkflowHeader({ assignment, step }: { assignment: Assignment; step: number }) {
  const steps = [{ label: 'Opdracht', href: `/assignments/${assignment.id}/brief` }, { label: 'SEO-briefing', href: `/assignments/${assignment.id}/brief` }, { label: 'Artikel', href: `/assignments/${assignment.id}/article` }, { label: 'Menselijke beoordeling', href: `/assignments/${assignment.id}/review` }];
  return <><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 15, marginBottom: 19 }}><Link href="/" className="link-muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }} data-testid="link-back-overview"><ArrowLeft size={14} />Terug naar overzicht</Link><StatusPill status={assignment.status} /></div><div className="progress-rail">{steps.map((item, index) => <div className={`progress-step ${index < step ? 'done' : ''} ${index === step ? 'current' : ''}`} key={item.label}><Link href={item.href} className="progress-node" data-testid={`link-workflow-step-${index}`}>{index < step ? <Check size={12} /> : `0${index + 1}`}</Link><span className="progress-label">{item.label}</span>{index < steps.length - 1 && <div className="progress-line" />}</div>)}</div></>;
}

export function MissingState() {
  return <div className="card empty-state"><AlertCircle size={30} /><h3>Opdracht niet gevonden</h3><p>Dit lokale record is mogelijk verwijderd of de link is niet meer actueel.</p><Link href="/" className="button button-primary" data-testid="button-missing-return">Terug naar overzicht</Link></div>;
}
