import { useEffect, useMemo, useState } from 'react';
import { Route, Router as WouterRouter, Switch } from 'wouter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { YellowlimersPage } from './pages/yellowlimers-page';
import { AuthGate } from './components/auth-gate';
import { ArticlePreviewPage } from './pages/article-preview-page';
import { ReviewArticlePage, ReviewQueuePage } from './pages/review-queue-page';
import { ReadyPage } from './pages/ready-page';
import { SemrushPage } from './pages/semrush-page';
import { SearchConsolePage } from './pages/search-console-page';
import { StudioData, id, initialData, StudioContextValue, StudioContext } from './lib/studio';
import { Shell } from './components/studio-ui';
import { HomePage } from './pages/home-page';
import { DashboardPage } from './pages/dashboard-page';
import { PartnersPage } from './pages/partners-page';
import { PartnerDetailPage } from './pages/partner-detail-page';
import { NewAssignmentPage } from './pages/new-assignment-page';
import { BriefPage } from './pages/brief-page';
import { ArticlePage } from './pages/article-page';
import { ReviewPage } from './pages/review-page';
import { HistoryPage } from './pages/history-page';
import { NewArticleChooser, OptimizationResultPage } from './pages/optimize-page';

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
    <Route path="/assignments/new">{() => <NewArticleChooser newArticle={<NewAssignmentPage />} />}</Route>
    <Route path="/optimaliseren/:id" component={OptimizationResultPage} />
    <Route path="/assignments/:id/brief" component={BriefPage} />
    <Route path="/assignments/:id/article" component={ArticlePage} />
    <Route path="/assignments/:id/review" component={ReviewPage} />
    <Route path="/artikel-voorbeeld/:genId" component={ArticlePreviewPage} />
    <Route path="/controle" component={ReviewQueuePage} />
    <Route path="/controle/:id" component={ReviewArticlePage} />
    <Route path="/klaar" component={ReadyPage} />
    <Route path="/history" component={HistoryPage} />
    <Route component={NotFound} />
  </Switch></ErrorBoundary></Shell>;
}

export default App;
