import { useCallback, useRef, useState, type ReactNode } from 'react';
import {
  AudioWaveform,
  BookOpen,
  Compass,
  History,
  Home,
  Languages,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useDialogFocusTrap } from '../hooks/useDialogFocusTrap';
import { useI18n } from '../i18n/useI18n';
import type { TranslationKey } from '../i18n/translations';
import type { PageId } from '../types/tutor';
import { GlobalVoiceAssistant } from './GlobalVoiceAssistant';

interface NavItem {
  id: PageId;
  icon: typeof Home;
  labelKey: TranslationKey;
}

const NAV_ITEMS: readonly NavItem[] = [
  { id: 'home', icon: Home, labelKey: 'nav.home' },
  { id: 'tutor', icon: MessageSquare, labelKey: 'nav.tutor' },
  { id: 'blint', icon: AudioWaveform, labelKey: 'nav.blint' },
  { id: 'explore', icon: Compass, labelKey: 'nav.explore' },
  { id: 'languages', icon: Languages, labelKey: 'nav.languages' },
  { id: 'learning', icon: BookOpen, labelKey: 'nav.learning' },
  { id: 'history', icon: History, labelKey: 'nav.history' },
  { id: 'settings', icon: Settings, labelKey: 'nav.settings' },
];

export function AppShell({ children }: { children: ReactNode }) {
  const {
    currentPage,
    navigate,
    settings,
    updateSettings,
    serverMode,
    toasts,
    dismissToast,
  } = useApp();
  const { t } = useI18n();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileDrawerRef = useRef<HTMLDivElement | null>(null);
  const closeMobileMenu = useCallback(() => setMobileMenuOpen(false), []);

  useDialogFocusTrap(mobileMenuOpen, mobileDrawerRef, closeMobileMenu);

  const collapsed = settings.sidebarCollapsed;
  const effectiveLive = serverMode === 'live' && !settings.preferLocalDemoMode;
  const isBlintDistractionFree =
    currentPage === 'blint' && settings.blintDistractionFree;

  const handleSelectPage = (page: PageId) => {
    navigate(page);
    setMobileMenuOpen(false);
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-slate-900 focus:px-4 focus:py-2 focus:text-sm font-medium focus:text-white dark:focus:bg-teal-700"
      >
        {t('nav.skipToMain')}
      </a>

      {/* Desktop Collapsible Sidebar */}
      {!isBlintDistractionFree && (
        <aside
          aria-label="Primary platform navigation"
          className={`hidden lg:flex lg:flex-col lg:shrink-0 border-r border-slate-200 bg-white transition-[width] duration-200 dark:border-slate-800 dark:bg-slate-900 ${
            collapsed ? 'w-[74px]' : 'w-[248px]'
          }`}
        >
          <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
            {!collapsed && (
              <button
                type="button"
                onClick={() => handleSelectPage('home')}
                className="cursor-pointer font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap"
              >
                Speak2Learn
              </button>
            )}
            <button
              type="button"
              onClick={() => updateSettings({ sidebarCollapsed: !collapsed })}
              aria-label={collapsed ? t('nav.expandSidebar') : t('nav.collapseSidebar')}
              aria-expanded={!collapsed}
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white transition-colors"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>

          <nav aria-label="Main sections" className="flex-1 space-y-1 p-3">
            {NAV_ITEMS.map(({ id, icon: Icon, labelKey }) => {
              const active = currentPage === id;
              const label = t(labelKey);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectPage(id)}
                  aria-current={active ? 'page' : undefined}
                  title={collapsed ? label : undefined}
                  className={`flex min-h-[42px] w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-teal-700 text-white dark:bg-teal-700'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                  } ${collapsed ? 'justify-center px-0' : ''}`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {!collapsed && <span className="truncate">{label}</span>}
                </button>
              );
            })}
          </nav>

          {!collapsed && (
            <div className="border-t border-slate-200 px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
              <p className="font-medium text-slate-700 dark:text-slate-300">
                {effectiveLive ? t('nav.modeLive') : t('nav.modeDemo')}
              </p>
              <p className="mt-0.5">{t('nav.tagline')}</p>
            </div>
          )}
        </aside>
      )}

      {/* Main Viewport Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact Mobile Top Header (hidden on desktop) */}
        {!isBlintDistractionFree && (
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm lg:hidden dark:border-slate-800 dark:bg-slate-900/95">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label={t('nav.openMenu')}
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => handleSelectPage('home')}
                className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap"
              >
                Speak2Learn
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                handleSelectPage(currentPage === 'blint' ? 'tutor' : 'blint')
              }
              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap shrink-0"
            >
              <AudioWaveform className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{currentPage === 'blint' ? t('nav.tutor') : t('nav.blint')}</span>
            </button>
          </header>
        )}

        <main id="main-content" tabIndex={-1} className="flex min-h-0 flex-1 flex-col focus:outline-none">
          {children}
        </main>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          ref={mobileDrawerRef}
          tabIndex={-1}
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={t('nav.openMenu')}
        >
          <div className="flex h-full w-72 max-w-[82vw] flex-col bg-white shadow-xl dark:bg-slate-900">
            <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
              <span className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Speak2Learn
              </span>
              <button
                type="button"
                onClick={closeMobileMenu}
                aria-label={t('nav.closeMenu')}
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <nav aria-label="Mobile sections" className="flex-1 space-y-1 overflow-y-auto p-3">
              {NAV_ITEMS.map(({ id, icon: Icon, labelKey }) => {
                const active = currentPage === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleSelectPage(id)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex min-h-[44px] w-full cursor-pointer items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                      active
                        ? 'bg-teal-700 text-white dark:bg-teal-700'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t(labelKey)}</span>
                  </button>
                );
              })}
            </nav>

            <div className="border-t border-slate-200 p-4 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
              {effectiveLive ? t('nav.modeLive') : t('nav.modeDemo')}
            </div>
          </div>
          <div
            className="flex-1 bg-slate-900/45 backdrop-blur-[1px]"
            onClick={closeMobileMenu}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Persistent Global Voice Assistant available on all 8 pages */}
      <GlobalVoiceAssistant />

      {/* Accessible Toast Notifications (top-right so they never cover the bottom-right voice orb) */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed top-4 right-4 z-50 flex flex-col gap-2 max-w-sm"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg dark:border-slate-700 dark:bg-slate-800"
            >
              <span>{toast.message}</span>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="rounded p-1 text-slate-300 hover:text-white"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
