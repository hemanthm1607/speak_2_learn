import { lazy, Suspense } from 'react';
import { AppShell } from './components/AppShell';
import { AppProvider, useApp } from './context/AppContext';
import { VoiceAssistantProvider } from './context/VoiceAssistantContext';
import { HomePage } from './pages/HomePage';

const TutorPage = lazy(() =>
  import('./pages/TutorPage').then((m) => ({ default: m.TutorPage }))
);
const BlintModePage = lazy(() =>
  import('./pages/BlintModePage').then((m) => ({ default: m.BlintModePage }))
);
const ExplorePage = lazy(() =>
  import('./pages/ExplorePage').then((m) => ({ default: m.ExplorePage }))
);
const LanguageLearningPage = lazy(() =>
  import('./pages/LanguageLearningPage').then((m) => ({
    default: m.LanguageLearningPage,
  }))
);
const MyLearningPage = lazy(() =>
  import('./pages/MyLearningPage').then((m) => ({ default: m.MyLearningPage }))
);
const HistoryPage = lazy(() =>
  import('./pages/HistoryPage').then((m) => ({ default: m.HistoryPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

function PageLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-1 items-center justify-center p-8 text-sm font-medium text-slate-600 dark:text-slate-300"
    >
      Loading view…
    </div>
  );
}

function ActivePageView() {
  const { currentPage } = useApp();

  switch (currentPage) {
    case 'home':
      return <HomePage />;
    case 'tutor':
      return <TutorPage />;
    case 'blint':
      return <BlintModePage />;
    case 'explore':
      return <ExplorePage />;
    case 'languages':
      return <LanguageLearningPage />;
    case 'learning':
      return <MyLearningPage />;
    case 'history':
      return <HistoryPage />;
    case 'settings':
      return <SettingsPage />;
    default:
      return <HomePage />;
  }
}

export default function App() {
  return (
    <AppProvider>
      <VoiceAssistantProvider>
        <AppShell>
          <Suspense fallback={<PageLoadingFallback />}>
            <ActivePageView />
          </Suspense>
        </AppShell>
      </VoiceAssistantProvider>
    </AppProvider>
  );
}
