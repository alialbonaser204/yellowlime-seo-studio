import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';

export type Status = 'draft' | 'brief_ready' | 'in_review' | 'approved' | 'rejected' | 'ready';
export type Partner = {
  id: string; companyName: string; websiteUrl: string; description: string; products: string;
  services: string; targetAudience: string; toneOfVoice: string; writingGuidelines: string;
  useWords: string; avoidWords: string; importantFacts: string; location: string;
  wordpressUrl: string; semrushProject: string; createdAt: string; updatedAt: string;
  profileStatus?: string;
};
export type SEOBriefing = {
  primaryKeyword: string; searchVolume: string; relatedKeywords: string[]; intent: string;
  competitors: string[]; recommendedStructure: string[];
};
export type ArticleVersion = {
  id: string; versionNumber: number; content: string; metaTitle: string; metaDescription: string;
  authorType: 'claude' | 'human'; reason: string; createdAt: string; modelName: string; promptVersion: string;
};
export type CheckType = { label: string; status: 'pass' | 'warn'; score: string; detail: string };
export type AgentLog = { id: string; step: string; status: string; detail: string; createdAt: string };
export type Assignment = {
  id: string; partnerId: string; reviewerId?: number; subject: string; contentGoal: string; targetAudience: string;
  pageType: string; instructions: string; status: Status; createdAt: string; updatedAt: string;
  seoBriefing?: SEOBriefing; article?: ArticleVersion; articleDbId?: number; versions: ArticleVersion[]; checks: CheckType[];
  review?: { status: 'pending' | 'approved' | 'rejected'; feedback: string; reviewedAt?: string };
  logs: AgentLog[];
  briefingDbId?: number;
  seoResearchStatus?: 'pending' | 'success' | 'failed';
};
export type StudioData = { partners: Partner[]; assignments: Assignment[] };

export const now = () => new Date().toISOString();
/** Shows markdown links ([text](url)) in article text as real links. */
export function withLinks(text: string): ReactNode {
  const parts: ReactNode[] = []; let last = 0;
  for (const m of text.matchAll(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g)) {
    parts.push(text.slice(last, m.index));
    parts.push(<a key={m.index} href={m[2]} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>{m[1]}</a>);
    last = (m.index ?? 0) + m[0].length;
  }
  parts.push(text.slice(last));
  return parts;
}
export const id = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
export const dateLabel = (value: string) => new Intl.DateTimeFormat('nl-NL', { month: 'short', day: 'numeric' }).format(new Date(value));
export const dateTimeLabel = (value: string) => new Intl.DateTimeFormat('nl-NL', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(value));

export function getPartnerName(localPartners: Partner[], dbPartners: { id: number; companyName: string }[], partnerId: string | number) {
  const dbPartner = dbPartners.find(p => String(p.id) === String(partnerId));
  if (dbPartner) return dbPartner.companyName;
  const localPartner = localPartners.find(p => String(p.id) === String(partnerId));
  if (localPartner) return localPartner.companyName;
  return 'Onbekende partner';
}

export const seedPartner: Partner = {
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

export const seedArticle = (subject: string, version = 1): ArticleVersion => ({
  id: `version-${subject.slice(0, 4)}-${version}`, versionNumber: version,
  content: `Choosing a pair of everyday shoes is a small decision with a long tail. The right pair should feel good on a Monday commute, hold up through a wet weekend, and make sense for the way it was made.\n\n## Start with the material story\n\nLook beyond a single sustainability claim. Recycled knit can reduce demand for virgin fibers, while algae-based foam gives a fast-growing material a useful second life. What matters is the full picture: where materials come from, how the shoe is assembled, and what happens when it reaches the end of its first chapter.\n\n## Match the shoe to the way you move\n\nA thoughtful choice starts with an honest inventory of your week. If you walk between meetings, prioritize a stable sole and a breathable upper. If travel is the brief, choose a pair that dries quickly and can be repaired rather than replaced.\n\n## Care is part of the purchase\n\nA few minutes of care goes a long way. Brush away surface dirt, air shoes naturally, and follow the maker's specific guidance for the upper. When a sole or stitch eventually needs attention, a repair service can keep a favorite pair in rotation.\n\nNorthstar Footwear designs everyday pairs in Copenhagen and assembles them in Portugal, with a 24-month repair promise to help each pair go further.`, 
  metaTitle: `${subject} | Northstar Footwear`, metaDescription: 'A practical guide to choosing everyday footwear with considered materials, a comfortable fit, and a longer life.',
  authorType: version === 1 ? 'claude' : 'human', reason: version === 1 ? 'Initial mock Claude generation' : 'Improvement pass', createdAt: now(),
  modelName: 'claude-3-5-sonnet (mock)', promptVersion: 'yl-seo-brief-v2',
});

export const makeBrief = (subject: string): SEOBriefing => ({
  primaryKeyword: subject.toLowerCase().replace(/[?!]/g, ''),
  searchVolume: '1,900 / mo',
  relatedKeywords: ['best everyday walking shoes', 'sustainable footwear guide', 'how to choose comfortable shoes', 'shoes that last'],
  intent: 'Informational with a light commercial investigation. Readers want practical buying guidance before choosing a pair.',
  competitors: ['Good On You', 'The Good Trade', 'REI Co-op Journal'],
  recommendedStructure: ['Define the decision in plain language', 'Compare materials and construction', 'Give a use-case buying framework', 'Close with care and repair advice'],
});

export const seedAssignments: Assignment[] = [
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

export const initialData: StudioData = { partners: [seedPartner], assignments: seedAssignments };

export type StudioContextValue = {
  data: StudioData; updatePartner: (partner: Partner) => void; deletePartner: (partnerId: string) => void;
  addAssignment: (assignment: Assignment) => void; updateAssignment: (assignment: Assignment) => void;
  addToast: (message: string) => void; toast: string;
};
export const StudioContext = createContext<StudioContextValue | null>(null);
export const useStudio = () => {
  const context = useContext(StudioContext);
  if (!context) throw new Error('Studio context is missing');
  return context;
};
export function getPartner(data: StudioData, partnerId: string) { return data.partners.find((partner) => partner.id === partnerId); }
