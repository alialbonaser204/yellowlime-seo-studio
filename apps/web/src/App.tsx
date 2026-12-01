import { createContext, useContext, useEffect, useMemo, useState, useRef } from 'react';
import brandMark from './assets/yellowlime-mark.png';
import brandWordmark from './assets/yellowlime-wordmark.png';
import type { ReactNode } from 'react';
import { Link, Route, Router as WouterRouter, Switch, useLocation, useParams } from 'wouter';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  FileEdit,
  FileText,
  History,
  Home,
  Info,
  LayoutDashboard,
  LockKeyhole,
  Menu,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  TriangleAlert,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import NotFound from '@/pages/not-found';
import { YellowlimersPage } from './pages/yellowlimers-page';
import { TopicCheckCard, WebsiteArticlesSection, useTopicCheck } from './components/website-articles';
import { GoogleAccountMenu, SearchConsoleSection } from './components/search-console';
import { AI_FIELDS, AiEvidence, AiFieldButton, AiPagesUsed, PROFILE_STEPS, useProfileAi } from './components/profile-ai';
import { ProgressPanel, useEstimatedProgress } from './components/progress-panel';
import { useWritingProgress, WRITING_STEPS } from './components/writing-progress';
import { TopicWizard } from './components/topic-wizard';
import { InternalLinksCard } from './components/internal-links';
import { ArticleQualityCard } from './components/article-quality';
import { OutlineEditor } from './components/outline-editor';
import type { ArticleOutline } from '@yellowlime/api-client-react';
import { SquareCropper } from './components/square-cropper';
import { useImageUpload } from './hooks/use-image-upload';
import { ICONS } from './pages/yellowlimers-page';
import { UserCircle, LogOut, Eye, Moon, Sun } from 'lucide-react';
import { useTheme } from './lib/theme';
import { AuthGate, useAuth } from './components/auth-gate';
import { AvatarIcon } from './components/avatar-icon';
import { SeoResearchView } from './components/seo-research-view';
import { ArticlePreviewPage } from './pages/article-preview-page';
import { ConceptButtons } from './components/concept-buttons';
import { ReviewArticlePage, ReviewQueuePage, useReviewCount } from './pages/review-queue-page';
import { SemrushPage } from './pages/semrush-page';
import { SearchConsolePage } from './pages/search-console-page';
import { Spotlight } from './components/spotlight';
import { notifyTaskDone, prepareTaskNotifications } from './lib/task-notify';

const failedInlineAvatarImages = new Set<string>();

function InlineAvatar({ type, value }: { type: string, value: string }) {
  const [imageFailed, setImageFailed] = useState(() => failedInlineAvatarImages.has(value));
  if (type === 'image' && !imageFailed) return <img src={`/api/storage${value}`} alt="" onError={() => { failedInlineAvatarImages.add(value); setImageFailed(true); }} style={{ width: 18, height: 18, borderRadius: 4, objectFit: 'cover' }} />;
  return <AvatarIcon value={value} size={18} />;
}
import { 
  useListPartners, 
  useCreatePartner, 
  getListPartnersQueryKey, 
  useCreateBriefing, 
  useListBriefings, 
  getListBriefingsQueryKey,
  useListYellowlimers,
  useCreateArticle,
  useListArticleReviews,
  useCreateArticleReview,
  useGetSeoResearch,
  getGetSeoResearchQueryKey,
  useRunSeoResearch,
  useGetPartnerProfile,
  useUpdatePartner,
  useRemovePartner,
  getGetPartnerProfileQueryKey,
  useAnalyzePartnerWebsite,
  useSavePartnerProfileReview,
  useApprovePartnerProfile,
  useRejectPartnerProfile,
  useListArticleGenerations,
  getListArticleGenerationsQueryKey,
  useGenerateArticleGeneration,
  useSuggestArticleOutline
} from '@yellowlime/api-client-react';

type Status = 'draft' | 'brief_ready' | 'in_review' | 'approved' | 'rejected' | 'ready';
type Partner = {
  id: string; companyName: string; websiteUrl: string; description: string; products: string;
  services: string; targetAudience: string; toneOfVoice: string; writingGuidelines: string;
  useWords: string; avoidWords: string; importantFacts: string; location: string;
  wordpressUrl: string; semrushProject: string; createdAt: string; updatedAt: string;
  profileStatus?: string;
};
type SEOBriefing = {
  primaryKeyword: string; searchVolume: string; relatedKeywords: string[]; intent: string;
  competitors: string[]; recommendedStructure: string[];
};
type ArticleVersion = {
  id: string; versionNumber: number; content: string; metaTitle: string; metaDescription: string;
  authorType: 'claude' | 'human'; reason: string; createdAt: string; modelName: string; promptVersion: string;
};
type CheckType = { label: string; status: 'pass' | 'warn'; score: string; detail: string };
type AgentLog = { id: string; step: string; status: string; detail: string; createdAt: string };
type Assignment = {
  id: string; partnerId: string; reviewerId?: number; subject: string; contentGoal: string; targetAudience: string;
  pageType: string; instructions: string; status: Status; createdAt: string; updatedAt: string;
  seoBriefing?: SEOBriefing; article?: ArticleVersion; articleDbId?: number; versions: ArticleVersion[]; checks: CheckType[];
  review?: { status: 'pending' | 'approved' | 'rejected'; feedback: string; reviewedAt?: string };
  logs: AgentLog[];
  briefingDbId?: number;
  seoResearchStatus?: 'pending' | 'success' | 'failed';
};
type StudioData = { partners: Partner[]; assignments: Assignment[] };

const now = () => new Date().toISOString();
/** Shows markdown links ([text](url)) in article text as real links. */
function withLinks(text: string): ReactNode {
  const parts: ReactNode[] = []; let last = 0;
  for (const m of text.matchAll(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g)) {
    parts.push(text.slice(last, m.index));
    parts.push(<a key={m.index} href={m[2]} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>{m[1]}</a>);
    last = (m.index ?? 0) + m[0].length;
  }
  parts.push(text.slice(last));
  return parts;
}
const id = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
const dateLabel = (value: string) => new Intl.DateTimeFormat('nl-NL', { month: 'short', day: 'numeric' }).format(new Date(value));
const dateTimeLabel = (value: string) => new Intl.DateTimeFormat('nl-NL', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(value));

function getPartnerName(localPartners: Partner[], dbPartners: { id: number; companyName: string }[], partnerId: string | number) {
  const dbPartner = dbPartners.find(p => String(p.id) === String(partnerId));
  if (dbPartner) return dbPartner.companyName;
  const localPartner = localPartners.find(p => String(p.id) === String(partnerId));
  if (localPartner) return localPartner.companyName;
  return 'Onbekende partner';
}

const seedPartner: Partner = {
  id: 'partner-northstar', companyName: 'Northstar Footwear', websiteUrl: 'northstarfootwear.co',
  description: 'A Copenhagen-rooted footwear studio making everyday shoes from low-impact materials.',
  products: 'Recycled-knit trainers, algae foam sandals, vegetable-tanned leather boots',
  services: 'Direct-to-consumer footwear, repair program, fit consultations',
  targetAudience: 'Design-conscious commuters, practical travelers, and low-impact shoppers',
  toneOfVoice: 'Warm, clear, quietly optimistic. Never preachy.',
  writingGuidelines: 'Prefer concrete material details and useful care advice. Make sustainability specific.',
  useWords: 'considered, low-impact, made to last, traceable',
  avoidWords: 'eco-friendly, guilt-free, revolutionary, greenwashing',
  importantFacts: 'The studio offers free repairs for 24 months. Shoes are designed in Copenhagen and assembled in Portugal.',
  location: 'Copenhagen, Denmark', wordpressUrl: 'https://northstarfootwear.co/wp-admin',
  semrushProject: 'Northstar / Organic Growth', createdAt: '2025-01-12T10:00:00.000Z', updatedAt: now(),
};

const seedArticle = (subject: string, version = 1): ArticleVersion => ({
  id: `version-${subject.slice(0, 4)}-${version}`, versionNumber: version,
  content: `Choosing a pair of everyday shoes is a small decision with a long tail. The right pair should feel good on a Monday commute, hold up through a wet weekend, and make sense for the way it was made.\n\n## Start with the material story\n\nLook beyond a single sustainability claim. Recycled knit can reduce demand for virgin fibers, while algae-based foam gives a fast-growing material a useful second life. What matters is the full picture: where materials come from, how the shoe is assembled, and what happens when it reaches the end of its first chapter.\n\n## Match the shoe to the way you move\n\nA thoughtful choice starts with an honest inventory of your week. If you walk between meetings, prioritize a stable sole and a breathable upper. If travel is the brief, choose a pair that dries quickly and can be repaired rather than replaced.\n\n## Care is part of the purchase\n\nA few minutes of care goes a long way. Brush away surface dirt, air shoes naturally, and follow the maker's specific guidance for the upper. When a sole or stitch eventually needs attention, a repair service can keep a favorite pair in rotation.\n\nNorthstar Footwear designs everyday pairs in Copenhagen and assembles them in Portugal, with a 24-month repair promise to help each pair go further.`, 
  metaTitle: `${subject} | Northstar Footwear`, metaDescription: 'A practical guide to choosing everyday footwear with considered materials, a comfortable fit, and a longer life.',
  authorType: version === 1 ? 'claude' : 'human', reason: version === 1 ? 'Initial mock Claude generation' : 'Improvement pass', createdAt: now(),
  modelName: 'claude-3-5-sonnet (mock)', promptVersion: 'yl-seo-brief-v2',
});

const makeBrief = (subject: string): SEOBriefing => ({
  primaryKeyword: subject.toLowerCase().replace(/[?!]/g, ''),
  searchVolume: '1,900 / mo',
  relatedKeywords: ['best everyday walking shoes', 'sustainable footwear guide', 'how to choose comfortable shoes', 'shoes that last'],
  intent: 'Informational with a light commercial investigation. Readers want practical buying guidance before choosing a pair.',
  competitors: ['Good On You', 'The Good Trade', 'REI Co-op Journal'],
  recommendedStructure: ['Define the decision in plain language', 'Compare materials and construction', 'Give a use-case buying framework', 'Close with care and repair advice'],
});

const seedAssignments: Assignment[] = [
  {
    id: 'assignment-materials', partnerId: seedPartner.id, subject: 'How to choose everyday shoes that last',
    contentGoal: 'Help readers make a confident footwear decision while showing the value of durable, considered materials.',
    targetAudience: 'Design-conscious commuters comparing their next everyday pair', pageType: 'Editorial guide',
    instructions: 'Keep claims specific. Include a useful care section and do not use the phrase “eco-friendly”.',
    status: 'in_review', createdAt: '2025-02-18T09:20:00.000Z', updatedAt: '2025-02-21T14:10:00.000Z',
    seoBriefing: makeBrief('How to choose everyday shoes that last'), article: seedArticle('How to choose everyday shoes that last'),
    versions: [seedArticle('How to choose everyday shoes that last')],
    checks: [
      { label: 'Primary keyword in title', status: 'pass', score: '100', detail: 'The title aligns with the assigned primary keyword.' },
      { label: 'Reading ease', status: 'pass', score: '78', detail: 'Short paragraphs and concrete language keep the article skimmable.' },
      { label: 'Brand vocabulary', status: 'pass', score: '96', detail: 'Preferred language is present and restricted phrases are absent.' },
      { label: 'Citation opportunity', status: 'warn', score: '—', detail: 'Consider adding one source for material durability claims.' },
    ],
    review: { status: 'pending', feedback: '' },
    logs: [
      { id: 'log-1', step: 'Brief reviewed', status: 'complete', detail: 'Semrush topic and competitor signals accepted.', createdAt: '2025-02-18T09:25:00.000Z' },
      { id: 'log-2', step: 'Article generated', status: 'complete', detail: 'Mock Claude generated version 1 from the briefing.', createdAt: '2025-02-18T09:31:00.000Z' },
      { id: 'log-3', step: 'Awaiting human review', status: 'current', detail: 'The publication gate is held for a Yellowlime editor.', createdAt: '2025-02-21T14:10:00.000Z' },
    ],
  },
  {
    id: 'assignment-sandals', partnerId: seedPartner.id, subject: 'Algae foam sandals: what to know before buying',
    contentGoal: 'Turn material curiosity into clear product understanding.', targetAudience: 'Summer travelers and light-footprint shoppers',
    pageType: 'Buying guide', instructions: 'Lead with the reader question. Keep the science useful, not overly technical.',
    status: 'brief_ready', createdAt: '2025-02-20T11:00:00.000Z', updatedAt: '2025-02-20T11:18:00.000Z',
    seoBriefing: makeBrief('Algae foam sandals: what to know before buying'), versions: [], checks: [], logs: [
      { id: 'log-4', step: 'SEO briefing ready', status: 'current', detail: 'Mock Semrush data is ready for editorial review.', createdAt: '2025-02-20T11:18:00.000Z' },
    ],
  },
  {
    id: 'assignment-repair', partnerId: seedPartner.id, subject: 'When to repair your shoes instead of replacing them',
    contentGoal: 'Make Northstar’s repair promise tangible with practical signals readers can use.', targetAudience: 'Existing customers with worn everyday shoes',
    pageType: 'Advice article', instructions: '', status: 'approved', createdAt: '2025-02-16T13:40:00.000Z', updatedAt: '2025-02-19T16:20:00.000Z',
    seoBriefing: makeBrief('When to repair your shoes instead of replacing them'), article: seedArticle('When to repair your shoes instead of replacing them'),
    versions: [seedArticle('When to repair your shoes instead of replacing them')], checks: [
      { label: 'Primary keyword in title', status: 'pass', score: '100', detail: 'Title is aligned.' }, { label: 'Reading ease', status: 'pass', score: '82', detail: 'Clear and useful.' },
    ], review: { status: 'approved', feedback: 'Ready to move to publication preview.', reviewedAt: '2025-02-19T16:20:00.000Z' }, logs: [
      { id: 'log-5', step: 'Human approved', status: 'complete', detail: 'Approved by the assigned Yellowlimer after editorial review.', createdAt: '2025-02-19T16:20:00.000Z' },
    ],
  },
];

const initialData: StudioData = { partners: [seedPartner], assignments: seedAssignments };

type StudioContextValue = {
  data: StudioData; updatePartner: (partner: Partner) => void; deletePartner: (partnerId: string) => void;
  addAssignment: (assignment: Assignment) => void; updateAssignment: (assignment: Assignment) => void;
  addToast: (message: string) => void; toast: string;
};
const StudioContext = createContext<StudioContextValue | null>(null);
export const useStudio = () => {
  const context = useContext(StudioContext);
  if (!context) throw new Error('Studio context is missing');
  return context;
};
const appQueryClient = new QueryClient();

function App() {
  const [data, setData] = useState<StudioData>(() => {
    try { const saved = localStorage.getItem('yellowlime-studio'); return saved ? JSON.parse(saved) : initialData; } catch { return initialData; }
  });
  const [toast, setToast] = useState('');
  useEffect(() => { localStorage.setItem('yellowlime-studio', JSON.stringify(data)); }, [data]);
  useEffect(() => { if (!toast) return; const timer = window.setTimeout(() => setToast(''), 3000); return () => window.clearTimeout(timer); }, [toast]);
  const value = useMemo<StudioContextValue>(() => ({
    data, toast, addToast: setToast,
    updatePartner: (partner) => setData((current) => ({ ...current, partners: current.partners.some((item) => item.id === partner.id) ? current.partners.map((item) => item.id === partner.id ? partner : item) : [...current.partners, partner] })),
    deletePartner: (partnerId) => setData((current) => ({
      ...current,
      partners: current.partners.filter((item) => item.id !== partnerId),
      assignments: current.assignments.filter((item) => String(item.partnerId) !== String(partnerId)),
    })),
    addAssignment: (assignment) => setData((current) => ({ ...current, assignments: [assignment, ...current.assignments] })),
    updateAssignment: (assignment) => setData((current) => ({ ...current, assignments: current.assignments.map((item) => item.id === assignment.id ? assignment : item) })),
  }), [data, toast]);
  return <QueryClientProvider client={appQueryClient}><TooltipProvider><StudioContext.Provider value={value}><AuthGate onLogout={() => appQueryClient.clear()}><WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}><RoutedApp /></WouterRouter></AuthGate>{toast && <div className="toast" data-testid="toast-message">{toast}</div>}<Toaster /></StudioContext.Provider></TooltipProvider></QueryClientProvider>;
}

function RoutedApp() {
  return <Shell><ErrorBoundary resetKey={window.location.pathname}><Switch>
    <Route path="/" component={HomePage} />
    <Route path="/overzicht" component={DashboardPage} />
    <Route path="/partners" component={PartnersPage} />
    <Route path="/partners/:id" component={PartnerDetailPage} />
    <Route path="/semrush" component={SemrushPage} />
    <Route path="/search-console" component={SearchConsolePage} />
    <Route path="/yellowlimers" component={YellowlimersPage} />
    <Route path="/assignments/new" component={NewAssignmentPage} />
    <Route path="/assignments/:id/brief" component={BriefPage} />
    <Route path="/assignments/:id/article" component={ArticlePage} />
    <Route path="/assignments/:id/review" component={ReviewPage} />
    <Route path="/artikel-voorbeeld/:genId" component={ArticlePreviewPage} />
    <Route path="/controle" component={ReviewQueuePage} />
    <Route path="/controle/:id" component={ReviewArticlePage} />
    <Route path="/history" component={HistoryPage} />
    <Route component={NotFound} />
  </Switch></ErrorBoundary></Shell>;
}

function Shell({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();
  useEffect(() => { if (!open) return; const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); }; window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey); }, [open]);
  const reviewCount = useReviewCount();
  const theme = useTheme();
  const nav = [{ href: '/', label: 'Home', icon: Home }, { href: '/overzicht', label: 'Overzicht', icon: LayoutDashboard }, { href: '/partners', label: 'Partners', icon: Users }, { href: '/semrush', label: 'Semrush', icon: BarChart3 }, { href: '/search-console', label: 'Search Console', icon: Search }, { href: '/yellowlimers', label: 'Beheer Yellowlimers', icon: Users }, { href: '/history', label: 'Geschiedenis', icon: History }];
  const title = location === '/' ? 'Home' : location === '/overzicht' ? 'Overzicht' : location.startsWith('/partners') ? 'Partners' : location.startsWith('/semrush') ? 'Semrush' : location.startsWith('/search-console') ? 'Search Console' : location.startsWith('/yellowlimers') ? 'Beheer Yellowlimers' : location.startsWith('/history') ? 'Geschiedenis' : location.includes('/brief') ? 'SEO-briefing' : location.includes('/article') ? 'Gegenereerd artikel' : location.includes('/review') ? 'Menselijke beoordeling' : location.startsWith('/controle') ? 'Controle' : location.startsWith('/artikel-voorbeeld') ? 'Conceptpagina' : 'Nieuw artikel';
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
      </div>
      <nav className="side-nav" style={{ marginTop: 10 }}>{nav.map(({ href, label, icon: Icon }) => <Link key={href} href={href} className={`side-link ${location === href ? 'active' : ''}`} data-testid={`link-nav-${label.toLowerCase()}`} onClick={() => setOpen(false)}><Icon /><span>{label}</span></Link>)}</nav>
      <div className="side-user"><span><strong>{user.name}</strong><small>{user.email}</small></span><GoogleAccountMenu /><div className="theme-switch" role="radiogroup" aria-label="Weergave">{(['licht', 'donker'] as const).map((c) => <button key={c} type="button" role="radio" aria-checked={theme.choice === c} className={theme.choice === c ? 'on' : ''} onClick={() => theme.set(c)}>{c === 'licht' ? <Sun size={13} /> : <Moon size={13} />}{c === 'licht' ? 'Licht' : 'Donker'}</button>)}</div><button type="button" className="side-link" onClick={() => { setOpen(false); void logout(); }} data-testid="button-logout"><LogOut /><span>Uitloggen</span></button></div>
    </aside>
    <div className="main"><header className="topbar"><button className="mobile-menu" onClick={() => setOpen((value) => !value)} data-testid="button-mobile-menu"><Menu size={20} /></button>{location === '/' ? <div className="breadcrumb" aria-hidden="true" /> : <div className="breadcrumb"><strong>{title}</strong></div>}<div className="top-actions"><button type="button" className="theme-toggle" onClick={theme.toggle} aria-label={theme.dark ? 'Lichte modus aanzetten' : 'Donkere modus aanzetten'} title={theme.dark ? 'Lichte modus' : 'Donkere modus'} data-testid="button-theme-toggle">{theme.dark ? <Sun size={17} /> : <Moon size={17} />}</button><span className="eyebrow" style={{ color: 'hsl(var(--muted-foreground))' }} data-testid="text-user">{user.name}</span><Link href="/assignments/new" className="button button-primary button-small" data-testid="button-top-new"><Plus size={14} /><span>Nieuw artikel</span></Link></div></header><main className="main-content">{children}</main></div>
  </div>;
}

function PageHeader({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  return <div className="page-header fade-up"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action}</div>;
}


function PartnerStatusBadge({ status }: { status?: string }) {
  if (!status || status === 'Nog niet opgebouwd') return <span className="status-pill" data-testid="profile-status" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}><i className="status-dot" style={{ background: 'currentColor' }} />Nog niet opgebouwd</span>;
  if (status === 'Wordt opgebouwd') return <span className="status-pill status-draft" data-testid="profile-status"><i className="status-dot" />Wordt opgebouwd</span>;
  if (status === 'Wacht op controle') return <span className="status-pill status-review" data-testid="profile-status"><i className="status-dot" />Wacht op controle</span>;
  if (status === 'Goedgekeurd') return <span className="status-pill status-approved" data-testid="profile-status"><i className="status-dot" />Goedgekeurd</span>;
  if (status === 'Afgekeurd') return <span className="status-pill status-rejected" data-testid="profile-status"><i className="status-dot" />Afgekeurd</span>;
  if (status === 'Analyse mislukt') return <span className="status-pill status-rejected" data-testid="profile-status" style={{ background: 'hsl(var(--destructive) / 0.1)', color: 'hsl(var(--destructive))' }}><i className="status-dot" style={{ background: 'currentColor' }} />Analyse mislukt</span>;
  return null;
}

function StatusPill({ status }: { status: Status }) {
  const labels: Record<Status, string> = { draft: 'Concept', brief_ready: 'Briefing klaar', in_review: 'In beoordeling', approved: 'Goedgekeurd', rejected: 'Aanpassingen nodig', ready: 'Klaar voor publicatie' };
  return <span className={`status-pill status-${status === 'brief_ready' ? 'brief' : status}`} data-testid={`status-${status}`}><i className="status-dot" />{labels[status]}</span>;
}

function SectionCard({ title, subtitle, children, className = '' }: { title: string; subtitle?: string; children: ReactNode; className?: string }) {
  return <section className={`card section-card ${className}`}><div className="section-title"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div></div>{children}</section>;
}

function getPartner(data: StudioData, partnerId: string) { return data.partners.find((partner) => partner.id === partnerId); }


/**
 * Homepage hero in the style of createliv.pages.dev: a large rounded "stage"
 * with a soft glow, the logo in an orbit with a moving dot, and the name with
 * a spaced subtitle. The logo animation (slow spin, shine, glow, typing) plays
 * once on load and again on hover or tap.
 */
/** Gedempt Yellowlime-groen podium onder het meebewegende licht. */
const HOME_STAGE_COLOR = 'rgba(168,201,160,0.72)';
const HOME_STAGE_COLOR_DARK = 'rgba(12,32,26,0.93)';

function HomeHero() {
  const dark = useIsDark();
  // The intro (spin-in, shine, typing "AI Agent") plays once and then stays.
  const [playing, setPlaying] = useState(false);
  useEffect(() => { const timer = setTimeout(() => setPlaying(true), 250); return () => clearTimeout(timer); }, []);

  // After the intro the logo keeps turning slowly; a mouse click speeds it up
  // for a moment, after which it slows down smoothly to the calm speed again.
  const orbit = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = orbit.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const BASE = 14; // degrees per second
    let angle = 0, speed = 0, target = BASE, last = 0, frame = 0, held = false;
    const startAfterIntro = setTimeout(() => { last = performance.now(); frame = requestAnimationFrame(tick); }, 4800);
    function tick(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!held) target = Math.max(BASE, target - (target - BASE) * 1.6 * dt); // slow down
      speed += (target - speed) * Math.min(1, 6 * dt);
      angle = (angle + speed * dt) % 360;
      el!.style.transform = `rotate(${angle}deg)`;
      frame = requestAnimationFrame(tick);
    }
    const down = () => {
      held = true;
      target = Math.min(720, Math.max(target, BASE) + 360);
      if (!frame) { clearTimeout(startAfterIntro); last = performance.now(); frame = requestAnimationFrame(tick); }
    };
    const up = () => { held = false; };
    // Only a click on the logo itself speeds it up; it keeps its angle.
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => { clearTimeout(startAfterIntro); cancelAnimationFrame(frame); el.removeEventListener('pointerdown', down); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
  }, []);

  return <section className="home-stage" aria-label="Yellowlime AI Agent">
    <Spotlight stageColor={dark ? HOME_STAGE_COLOR_DARK : HOME_STAGE_COLOR} glow={dark ? 0.32 : 1} anchorSelector=".home-mark" />
    <div className={`home-hero ${playing ? 'on' : ''}`}>
      <div className="home-orbit" ref={orbit} title="Klik om sneller te laten draaien">
        <span className="home-mark" role="img" aria-label="Yellowlime-logo" style={{ ['--mark' as string]: `url(${brandMark})` }} />
      </div>
      <h1 className="home-name">
        <span className="home-wm" role="img" aria-label="Yellowlime" style={{ ['--wm' as string]: `url(${brandWordmark})` }} />
        <span className="home-sub">AI Agent</span>
      </h1>
    </div>
  </section>;
}

/** True while the dark theme is on (follows the class on <html>). */
function useIsDark(): boolean {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  useEffect(() => {
    const obs = new MutationObserver(() => setDark(document.documentElement.classList.contains('dark')));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);
  return dark;
}

function HomePartners({ partners }: { partners: Array<{ id: number; companyName: string; websiteUrl: string; logoPath?: string | null }> }) {
  const host = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } };
  return <section className="home-section">
    <h2 className="home-heading">Onze partners</h2>
    <div className="home-cards">
      {partners.slice(0, 4).map((partner, index) => <Link key={partner.id} href={`/partners/${partner.id}`} className="home-card" style={{ ['--i' as string]: index }} data-testid={`home-partner-${partner.id}`}>
        {partner.logoPath
          ? <img className="home-card-photo" src={`/api/storage${partner.logoPath}`} alt="" />
          : <span className="home-card-letter" aria-hidden="true">{partner.companyName.trim().charAt(0).toUpperCase()}</span>}
        <span className="home-card-text"><b>{partner.companyName}</b><small>{host(partner.websiteUrl)}</small></span>
      </Link>)}
      <Link href="/partners" className="home-card home-card-new" style={{ ['--i' as string]: Math.min(partners.length, 4) }} data-testid="home-partner-new">
        <span className="home-plus" aria-hidden="true"><Plus size={18} /></span>
        <b>Nieuwe partner?</b><small>#partnertoevoegen</small>
      </Link>
    </div>
  </section>;
}

function HomePage() {
  const { data: dbPartners = [] } = useListPartners();
  return <><HomeHero />
    <div className="home-strip"><Link href="/overzicht" data-testid="home-strip-overview">Naar je overzicht <ArrowRight size={14} /></Link></div>
    <HomePartners partners={dbPartners} />
  </>;
}

function DashboardPage() {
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

/** The partner's square profile picture, or the first letter of the name. */
function PartnerAvatar({ partner, className = 'partner-symbol' }: { partner: { companyName: string; logoPath?: string | null }; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (partner.logoPath && !failed) return <img src={`/api/storage${partner.logoPath}`} alt="" className={`${className} partner-photo`} onError={() => setFailed(true)} />;
  return <div className={className}>{partner.companyName.trim().slice(0, 1).toUpperCase() || 'P'}</div>;
}

function PartnerModal({ onClose, partner }: { onClose: () => void; partner?: { id: number; companyName: string; websiteUrl: string; logoPath?: string | null } }) {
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


function PartnersPage() {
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



const PROFILE_FIELDS = [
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

const getFieldValue = (obj: any, key: string, type: string) => {
  if (!obj || !obj[key]) return '';
  if (type === 'array' && Array.isArray(obj[key])) return obj[key].join('\n');
  return obj[key] || '';
};

function PartnerDetailPage() {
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


function NewAssignmentPage() {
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

function WorkflowHeader({ assignment, step }: { assignment: Assignment; step: number }) {
  const steps = [{ label: 'Opdracht', href: `/assignments/${assignment.id}/brief` }, { label: 'SEO-briefing', href: `/assignments/${assignment.id}/brief` }, { label: 'Artikel', href: `/assignments/${assignment.id}/article` }, { label: 'Menselijke beoordeling', href: `/assignments/${assignment.id}/review` }];
  return <><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 15, marginBottom: 19 }}><Link href="/" className="link-muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }} data-testid="link-back-overview"><ArrowLeft size={14} />Terug naar overzicht</Link><StatusPill status={assignment.status} /></div><div className="progress-rail">{steps.map((item, index) => <div className={`progress-step ${index < step ? 'done' : ''} ${index === step ? 'current' : ''}`} key={item.label}><Link href={item.href} className="progress-node" data-testid={`link-workflow-step-${index}`}>{index < step ? <Check size={12} /> : `0${index + 1}`}</Link><span className="progress-label">{item.label}</span>{index < steps.length - 1 && <div className="progress-line" />}</div>)}</div></>;
}

function BriefPage() {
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
function ArticlePage() {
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

function ReviewPage() {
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

function HistoryPage() {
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

function MissingState() {
  return <div className="card empty-state"><AlertCircle size={30} /><h3>Opdracht niet gevonden</h3><p>Dit lokale record is mogelijk verwijderd of de link is niet meer actueel.</p><Link href="/" className="button button-primary" data-testid="button-missing-return">Terug naar overzicht</Link></div>;
}

export default App;