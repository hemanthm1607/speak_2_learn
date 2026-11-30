import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Check,
  Download,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  getLanguageOption,
  getSubjectLabel,
  LANGUAGE_OPTIONS,
  SUBJECT_OPTIONS,
} from '../data/languages';
import { useDialogFocusTrap } from '../hooks/useDialogFocusTrap';
import { useI18n } from '../i18n/useI18n';
import { exportConversationAsMarkdown } from '../store/storage';
import type { SubjectId } from '../types/tutor';

export function HistoryPage() {
  const {
    conversations,
    resumeConversation,
    renameConversation,
    toggleBookmarkConversation,
    deleteConversation,
    clearAllConversations,
    historySearchQuery: query,
    setHistorySearchQuery: setQuery,
    navigate,
    showToast,
  } = useApp();

  const { t } = useI18n();
  const [subjectFilter, setSubjectFilter] = useState<SubjectId | 'all'>('all');
  const [langFilter, setLangFilter] = useState<string>('all');
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = conversations.filter((conv) => {
      if (onlyBookmarked && !conv.bookmarked) return false;
      if (subjectFilter !== 'all' && conv.subject !== subjectFilter) return false;
      if (langFilter !== 'all' && conv.explanationLanguage !== langFilter) return false;
      if (!q) return true;
      return (
        conv.title.toLowerCase().includes(q) ||
        conv.messages.some((m) => m.content.toLowerCase().includes(q))
      );
    });
    return [...list].sort((a, b) =>
      sortOrder === 'newest'
        ? b.updatedAt.localeCompare(a.updatedAt)
        : a.updatedAt.localeCompare(b.updatedAt)
    );
  }, [conversations, langFilter, onlyBookmarked, query, sortOrder, subjectFilter]);

  const clearDialogRef = useRef<HTMLDivElement | null>(null);
  const closeClearDialog = useCallback(() => setConfirmClearAll(false), []);
  useDialogFocusTrap(confirmClearAll, clearDialogRef, closeClearDialog);

  const startRename = (id: string, currentTitle: string) => {
    setEditingId(id);
    setEditingTitle(currentTitle);
  };

  const commitRename = () => {
    if (editingId && editingTitle.trim()) {
      renameConversation(editingId, editingTitle.trim());
    }
    setEditingId(null);
    setEditingTitle('');
  };

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            {t('history.title')}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {t('history.subtitle')}
          </p>
        </div>

        {conversations.length > 0 && (
          <button
            type="button"
            onClick={() => setConfirmClearAll(true)}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-red-400 hover:text-red-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('history.clearAll')}</span>
          </button>
        )}
      </header>

      {/* Search & Filter Toolbar */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative md:col-span-5">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <label htmlFor="history-search" className="sr-only">
            {t('common.search')}
          </label>
          <input
            id="history-search"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('history.searchPlaceholder')}
            className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-slate-50/70 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-600 focus:border-teal-700 focus:bg-white focus-visible:ring-2 focus-visible:ring-teal-700 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400 dark:focus-visible:ring-teal-400"
          />
        </div>

        <select
          aria-label={t('common.allSubjects')}
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value as SubjectId | 'all')}
          className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-800 md:col-span-2 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        >
          <option value="all">{t('common.allSubjects')}</option>
          {SUBJECT_OPTIONS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>

        <select
          aria-label={t('common.allLanguages')}
          value={langFilter}
          onChange={(e) => setLangFilter(e.target.value)}
          className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-800 md:col-span-2 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        >
          <option value="all">{t('common.allLanguages')}</option>
          {LANGUAGE_OPTIONS.map((l) => (
            <option key={l.code} value={l.code}>
              {l.name}
            </option>
          ))}
        </select>

        <select
          aria-label={t('history.mostRecent')}
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')}
          className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-800 md:col-span-2 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        >
          <option value="newest">{t('history.mostRecent')}</option>
          <option value="oldest">{t('history.oldestFirst')}</option>
        </select>

        <button
          type="button"
          aria-pressed={onlyBookmarked}
          onClick={() => setOnlyBookmarked((prev) => !prev)}
          className={`inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-medium md:col-span-1 ${
            onlyBookmarked
              ? 'border-teal-700 bg-teal-700 text-white'
              : 'border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
          }`}
          title={t('history.savedOnly')}
        >
          <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="md:sr-only">{t('history.savedOnly')}</span>
        </button>
      </div>

      {/* Conversation List */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center space-y-3 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            {conversations.length === 0
              ? t('history.emptyTitle')
              : t('history.noMatchTitle')}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {conversations.length === 0
              ? t('history.emptyBody')
              : t('history.noMatchBody')}
          </p>
          {conversations.length === 0 && (
            <button
              type="button"
              onClick={() => navigate('tutor')}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
            >
              <span>{t('history.startConversation')}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((conv) => {
            const langObj = getLanguageOption(conv.explanationLanguage);
            const lastMsg = conv.messages[conv.messages.length - 1];
            const isEditing = editingId === conv.id;

            return (
              <article
                key={conv.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  {isEditing ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitRename();
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        aria-label="Edit conversation title"
                        className="min-h-[36px] flex-1 rounded-md border border-teal-600 bg-white px-2.5 text-sm text-slate-900 dark:bg-slate-800 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={commitRename}
                        aria-label="Save title"
                        className="rounded-md bg-teal-700 p-2 text-white"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        aria-label="Cancel rename"
                        className="rounded-md border border-slate-300 p-2 text-slate-600 dark:border-slate-700 dark:text-slate-300"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <h2 className="truncate font-display text-base font-semibold text-slate-900 dark:text-white">
                      {conv.title}
                    </h2>
                  )}

                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {conv.modeContext === 'blint' ? t('nav.blint') : t('nav.tutor')} · {langObj.name} ·{' '}
                    {getSubjectLabel(conv.subject)} ·{' '}
                    {t('history.messagesCount', { count: conv.messages.length })} ·{' '}
                    {new Date(conv.updatedAt).toLocaleString()}
                  </p>

                  {lastMsg && (
                    <p className="line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {lastMsg.content}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => resumeConversation(conv.id)}
                    className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
                  >
                    <span>{t('common.resume')}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleBookmarkConversation(conv.id)}
                    aria-label={conv.bookmarked ? 'Remove bookmark' : 'Bookmark conversation'}
                    aria-pressed={conv.bookmarked}
                    className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition-colors ${
                      conv.bookmarked
                        ? 'border-teal-600 bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300'
                        : 'border-slate-200 text-slate-600 hover:text-slate-900 dark:border-slate-700 dark:text-slate-400'
                    }`}
                  >
                    <Bookmark
                      className={`h-4 w-4 ${conv.bookmarked ? 'fill-current' : ''}`}
                      aria-hidden="true"
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => startRename(conv.id, conv.title)}
                    aria-label="Rename conversation"
                    className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 dark:border-slate-700 dark:text-slate-400"
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      exportConversationAsMarkdown(conv);
                      showToast('Conversation exported as Markdown.', 'success');
                    }}
                    aria-label="Export conversation"
                    className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 dark:border-slate-700 dark:text-slate-400"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteConversation(conv.id)}
                    aria-label="Delete conversation"
                    className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:border-red-300 hover:text-red-600 dark:border-slate-700 dark:text-slate-400"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {confirmClearAll && (
        <div
          ref={clearDialogRef}
          tabIndex={-1}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-history-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 space-y-4 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h2
              id="clear-history-title"
              className="font-display text-lg font-semibold text-slate-900 dark:text-white"
            >
              {t('dialogs.clearHistoryTitle')}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {t('dialogs.clearHistoryBody', { count: conversations.length })}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={closeClearDialog}
                className="min-h-[40px] cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  clearAllConversations();
                  setConfirmClearAll(false);
                }}
                className="min-h-[40px] cursor-pointer rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                {t('history.clearAll')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
