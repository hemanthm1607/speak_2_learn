import { useCallback, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  getTextDirection,
  isRtlLanguage,
  normalizeLocale,
  translate,
  type SupportedLocale,
  type TranslationKey,
} from './translations';

export interface I18nHandle {
  locale: SupportedLocale;
  dir: 'ltr' | 'rtl';
  isRtl: boolean;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
}

/**
 * Strictly bound to `settings.interfaceLanguage` so interface localization NEVER
 * leaks into or depends on Explanation, Learning, Recognition, or Tutor Voice languages.
 */
export function useI18n(): I18nHandle {
  const { settings } = useApp();
  const locale = normalizeLocale(settings.interfaceLanguage);
  const dir = getTextDirection(locale);
  const isRtl = isRtlLanguage(locale);

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) =>
      translate(locale, key, vars),
    [locale]
  );

  return useMemo(() => ({ locale, dir, isRtl, t }), [dir, isRtl, locale, t]);
}
