export const PAGE_READER_MESSAGE_ID = '__page_reader__';

export interface PageReadSegment {
  text: string;
  lang: string;
}

interface ExtractOptions {
  root?: ParentNode | null;
  defaultLang?: string;
}

const SKIPPED_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'TEMPLATE',
  'SVG',
  'PATH',
  'CIRCLE',
  'RECT',
  'LINE',
  'POLYGON',
  'POLYLINE',
  'G',
  'DEFS',
  'CANVAS',
  'IFRAME',
  'HEAD',
  'META',
  'LINK',
  'TITLE',
  'BR',
  'HR',
  'SOURCE',
  'TRACK',
  'NAV',
  'ASIDE',
  'FOOTER',
]);

const INTERACTIVE_TAGS = new Set(['BUTTON', 'A', 'INPUT', 'SELECT', 'TEXTAREA']);
const HEADING_TAGS = new Set(['H1', 'H2', 'H3', 'H4', 'H5', 'H6']);
const BLOCK_TAGS = new Set([
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'P',
  'LI',
  'DT',
  'DD',
  'BLOCKQUOTE',
  'FIGCAPTION',
  'CAPTION',
  'TH',
  'TD',
  'SUMMARY',
  'LEGEND',
  'LABEL',
]);

const SKIPPED_ROLES = new Set([
  'navigation',
  'menubar',
  'menu',
  'toolbar',
  'tablist',
  'banner',
  'contentinfo',
  'complementary',
  'search',
]);

const SCRIPT_LANG_MATCHERS: readonly { regex: RegExp; lang: string }[] = [
  { regex: /[\u0B80-\u0BFF]/, lang: 'ta-IN' }, // Tamil
  { regex: /[\u0900-\u097F]/, lang: 'hi-IN' }, // Devanagari / Hindi
  { regex: /[\u3040-\u30FF\u31F0-\u31FF]/, lang: 'ja-JP' }, // Hiragana / Katakana
  { regex: /[\u0600-\u06FF]/, lang: 'ar-SA' }, // Arabic
];

const SHORT_TO_BCP47: Record<string, string> = {
  en: 'en-US',
  ta: 'ta-IN',
  hi: 'hi-IN',
  es: 'es-ES',
  fr: 'fr-FR',
  de: 'de-DE',
  ja: 'ja-JP',
  ar: 'ar-SA',
};

function normalizeLangTag(raw: string | null | undefined, fallback: string): string {
  const cleaned = raw?.trim().replace(/_/g, '-');
  if (!cleaned) return fallback;
  const lower = cleaned.toLowerCase();
  if (SHORT_TO_BCP47[lower]) return SHORT_TO_BCP47[lower];
  const parts = lower.split('-');
  if (parts.length >= 2) {
    return `${parts[0]}-${parts[1].toUpperCase()}`;
  }
  return cleaned;
}

export function detectTextLanguage(text: string, inheritedLang: string): string {
  const baseInherited = normalizeLangTag(inheritedLang, 'en-US');
  const inheritedPrefix = baseInherited.split('-')[0].toLowerCase();

  for (const { regex, lang } of SCRIPT_LANG_MATCHERS) {
    if (regex.test(text)) {
      const scriptPrefix = lang.split('-')[0];
      if (inheritedPrefix === scriptPrefix) {
        return baseInherited;
      }
      return lang;
    }
  }
  return baseInherited;
}

function normalizeWhitespace(raw: string): string {
  return raw
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isMeaningfulText(raw: string): boolean {
  const cleaned = normalizeWhitespace(raw);
  if (!cleaned) return false;
  // Ignore decorative-only punctuation / symbols (e.g., "·", "•", "|", "—", "/")
  return /[\p{L}\p{N}]/u.test(cleaned);
}

function ensureSentenceEnding(text: string): string {
  const trimmed = normalizeWhitespace(text);
  if (!trimmed) return '';
  if (/[.!?।。؟:;]$/.test(trimmed)) return trimmed;
  return `${trimmed}.`;
}

function hasClassToken(el: Element, token: string): boolean {
  if (el.classList && typeof el.classList.contains === 'function') {
    return el.classList.contains(token);
  }
  const className = el.getAttribute('class') ?? '';
  return className.split(/\s+/).includes(token);
}

function isElementVisible(el: Element): boolean {
  const tag = el.tagName?.toUpperCase() ?? '';
  if (SKIPPED_TAGS.has(tag)) return false;

  if (el.getAttribute('data-page-reader-ignore') === 'true') return false;
  if (el.hasAttribute('hidden')) return false;
  if (el.hasAttribute('inert')) return false;
  if (el.getAttribute('aria-hidden') === 'true') return false;

  const role = (el.getAttribute('role') ?? '').trim().toLowerCase();
  if (SKIPPED_ROLES.has(role)) return false;

  // Skip visually-hidden sr-only helpers (skip links, icon-only accessible hints)
  if (hasClassToken(el, 'sr-only')) {
    return false;
  }

  const hasComputedStyle =
    typeof window !== 'undefined' && typeof window.getComputedStyle === 'function';

  if (hasComputedStyle) {
    try {
      const style = window.getComputedStyle(el);
      if (
        style.display === 'none' ||
        style.visibility === 'hidden' ||
        style.visibility === 'collapse' ||
        style.opacity === '0'
      ) {
        return false;
      }
    } catch {
      // Ignore detached or non-standard nodes
    }
  } else if (
    hasClassToken(el, 'hidden') &&
    !hasClassToken(el, 'lg:flex') &&
    !hasClassToken(el, 'sm:inline-flex')
  ) {
    return false;
  }

  // Check inline style fallback (useful in lightweight DOM environments)
  const inlineStyle = (el.getAttribute('style') ?? '').toLowerCase();
  if (/display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(?:\s*;|$)/.test(inlineStyle)) {
    return false;
  }

  return true;
}

function isElementTreeVisible(el: Element | null): boolean {
  let curr: Element | null = el;
  while (curr) {
    if (!isElementVisible(curr)) return false;
    curr = curr.parentElement;
  }
  return true;
}

function getEffectiveLang(el: Element | null, fallbackLang: string): string {
  let curr: Element | null = el;
  while (curr) {
    const langAttr = curr.getAttribute('lang');
    if (langAttr && langAttr.trim()) {
      return normalizeLangTag(langAttr, fallbackLang);
    }
    curr = curr.parentElement;
  }
  return normalizeLangTag(fallbackLang, 'en-US');
}

function getVisibleTextFromNode(node: Node): string {
  if (node.nodeType === 3) {
    return node.nodeValue ?? '';
  }
  if (node.nodeType !== 1) return '';
  const el = node as Element;
  if (!isElementVisible(el)) return '';
  const tag = el.tagName.toUpperCase();
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') {
    return '';
  }
  const parts: string[] = [];
  for (const child of Array.from(el.childNodes)) {
    const txt = getVisibleTextFromNode(child);
    if (txt) parts.push(txt);
  }
  return normalizeWhitespace(parts.join(' '));
}

function findAssociatedLabelElement(control: Element, scope: ParentNode): Element | null {
  const id = control.getAttribute('id');
  if (id && typeof scope.querySelector === 'function') {
    const escaped = id.replace(/"/g, '\\"');
    const byFor = scope.querySelector(`label[for="${escaped}"]`);
    if (byFor) return byFor;
  }
  let parent = control.parentElement;
  while (parent) {
    if (parent.tagName.toUpperCase() === 'LABEL') {
      return parent;
    }
    parent = parent.parentElement;
  }
  return null;
}

function getLabelTextForControl(
  control: Element,
  scope: ParentNode,
  consumedLabels: Set<Element>
): string {
  const labelEl = findAssociatedLabelElement(control, scope);

  if (labelEl) {
    consumedLabels.add(labelEl);
    const labelText = getVisibleTextFromNode(labelEl);
    if (isMeaningfulText(labelText)) {
      return labelText;
    }
  }

  const ariaLabel = normalizeWhitespace(control.getAttribute('aria-label') ?? '');
  if (isMeaningfulText(ariaLabel)) {
    return ariaLabel;
  }

  const ariaLabelledBy = control.getAttribute('aria-labelledby');
  if (ariaLabelledBy && typeof document !== 'undefined') {
    const ids = ariaLabelledBy.trim().split(/\s+/);
    const pieces = ids
      .map((id) => {
        const ref = document.getElementById(id);
        return ref ? getVisibleTextFromNode(ref) : '';
      })
      .filter(isMeaningfulText);
    if (pieces.length > 0) {
      return pieces.join(' ');
    }
  }

  return '';
}

function formatImportantFormControlSpeech(
  control: Element,
  scope: ParentNode,
  consumedLabels: Set<Element>
): string {
  const tag = control.tagName.toUpperCase();
  const label = getLabelTextForControl(control, scope, consumedLabels);

  if (tag === 'SELECT') {
    const selectEl = control as HTMLSelectElement;
    let selectedText = '';
    if (
      selectEl.options &&
      typeof selectEl.selectedIndex === 'number' &&
      selectEl.selectedIndex >= 0
    ) {
      selectedText = normalizeWhitespace(
        selectEl.options[selectEl.selectedIndex]?.textContent ?? ''
      );
    } else if (typeof control.querySelector === 'function') {
      const selectedOpt =
        control.querySelector('option[selected]') ?? control.querySelector('option');
      selectedText = normalizeWhitespace(selectedOpt?.textContent ?? '');
    }
    if (label && selectedText) return `${label}: ${selectedText}`;
    return selectedText || label;
  }

  if (tag === 'INPUT') {
    const inputEl = control as HTMLInputElement;
    const type = (control.getAttribute('type') ?? 'text').toLowerCase();

    if (type === 'hidden' || type === 'search') return '';

    if (type === 'checkbox' || type === 'radio') {
      const checked = Boolean(inputEl.checked) || control.hasAttribute('checked');
      const stateText = checked ? 'enabled' : 'off';
      return label ? `${label}: ${stateText}` : '';
    }

    if (type === 'range') {
      const valueText =
        normalizeWhitespace(control.getAttribute('aria-valuetext') ?? '') ||
        normalizeWhitespace(String(inputEl.value ?? control.getAttribute('value') ?? ''));
      if (label && valueText) return `${label}: ${valueText}`;
      return '';
    }

    // Skip empty text inputs (search bars, chat composers, filter inputs) so we don't read chrome noise
    const value = normalizeWhitespace(String(inputEl.value ?? control.getAttribute('value') ?? ''));
    if (!isMeaningfulText(value)) return '';
    return label ? `${label}: ${value}` : value;
  }

  if (tag === 'TEXTAREA') {
    const areaEl = control as HTMLTextAreaElement;
    const value = normalizeWhitespace(String(areaEl.value ?? control.textContent ?? ''));
    if (!isMeaningfulText(value)) return '';
    return label ? `${label}: ${value}` : value;
  }

  return '';
}

function hasRichCardContent(el: Element): boolean {
  if (typeof el.querySelector === 'function') {
    return Boolean(el.querySelector('h1, h2, h3, h4, h5, h6, p'));
  }
  for (const child of Array.from(el.children)) {
    const tag = child.tagName.toUpperCase();
    if (HEADING_TAGS.has(tag) || tag === 'P') return true;
  }
  return false;
}

function hasInteractiveOrBlockChildren(el: Element): boolean {
  for (const child of Array.from(el.children)) {
    const tag = child.tagName.toUpperCase();
    if (
      BLOCK_TAGS.has(tag) ||
      INTERACTIVE_TAGS.has(tag) ||
      tag === 'DIV' ||
      tag === 'SECTION' ||
      tag === 'ARTICLE' ||
      tag === 'UL' ||
      tag === 'OL' ||
      tag === 'DL' ||
      tag === 'NAV' ||
      tag === 'FORM' ||
      tag === 'HEADER' ||
      tag === 'FOOTER'
    ) {
      return true;
    }
  }
  return false;
}

interface RawChunk {
  text: string;
  lang: string;
}

function collectImportantChunksFromRoot(
  rootNode: Element,
  defaultLang: string,
  chunks: RawChunk[],
  visitedElements: Set<Element>,
  consumedLabels: Set<Element>,
  insideModalDialog: boolean
): void {
  const pushChunk = (rawText: string, el: Element) => {
    const cleaned = normalizeWhitespace(rawText);
    if (!isMeaningfulText(cleaned)) return;
    const inheritedLang = getEffectiveLang(el, defaultLang);
    const effectiveLang = detectTextLanguage(cleaned, inheritedLang);
    chunks.push({ text: ensureSentenceEnding(cleaned), lang: effectiveLang });
  };

  // Pre-scan visible form controls to associate <label> elements cleanly
  const controlSelector = 'input, select, textarea';
  if (typeof rootNode.querySelectorAll === 'function') {
    for (const control of Array.from(rootNode.querySelectorAll(controlSelector))) {
      if (!isElementVisible(control)) continue;
      const labelEl = findAssociatedLabelElement(control, rootNode);
      if (labelEl) {
        consumedLabels.add(labelEl);
      }
    }
  }

  const walk = (el: Element): void => {
    if (visitedElements.has(el)) return;
    if (!isElementVisible(el)) return;
    visitedElements.add(el);

    const tag = el.tagName.toUpperCase();
    const role = (el.getAttribute('role') ?? '').trim().toLowerCase();

    // Labels paired with a form control are handled via formatImportantFormControlSpeech
    if (tag === 'LABEL' && consumedLabels.has(el)) {
      const wrappedControl =
        typeof el.querySelector === 'function' ? el.querySelector(controlSelector) : null;
      if (wrappedControl && isElementVisible(wrappedControl)) {
        walk(wrappedControl);
      }
      return;
    }

    // Form controls: read configured selects/toggles/ranges/filled inputs; skip empty search/chat inputs
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') {
      const speech = formatImportantFormControlSpeech(el, rootNode, consumedLabels);
      if (speech) {
        pushChunk(speech, el);
      }
      return;
    }

    // Buttons & Links:
    // Priority 2 rule: Do NOT read repetitive UI chrome buttons/links (Save, Close, Replay, Navigation).
    // DO read:
    //  1) Explicitly marked [data-page-reader-include="true"] items
    //  2) Clickable content cards containing headings/paragraphs (walk their rich content children)
    //  3) Answer option buttons inside an active modal dialog (e.g., quiz choices)
    if (tag === 'BUTTON' || tag === 'A' || role === 'button' || role === 'tab' || role === 'switch') {
      if (el.getAttribute('data-page-reader-include') === 'true') {
        const text = getVisibleTextFromNode(el);
        pushChunk(text, el);
        return;
      }

      if (hasRichCardContent(el)) {
        for (const child of Array.from(el.children)) {
          walk(child);
        }
        return;
      }

      if (insideModalDialog && tag === 'BUTTON') {
        const text = getVisibleTextFromNode(el);
        // Include substantive quiz answer options while skipping short modal chrome ("Close", "Next", "Cancel")
        if (
          isMeaningfulText(text) &&
          !/^(close|cancel|dismiss|next|next question|finish|finish quiz|restart|restart quiz|retry|done|ok|confirm|back)$/i.test(
            text
          )
        ) {
          pushChunk(text, el);
        }
      }
      return;
    }

    // Headings
    if (HEADING_TAGS.has(tag)) {
      const text = getVisibleTextFromNode(el);
      pushChunk(text, el);
      return;
    }

    // Leaf content blocks (paragraphs, definitions, blockquotes, captions, legends)
    if (
      (tag === 'P' ||
        tag === 'DT' ||
        tag === 'DD' ||
        tag === 'BLOCKQUOTE' ||
        tag === 'FIGCAPTION' ||
        tag === 'LEGEND') &&
      !hasInteractiveOrBlockChildren(el)
    ) {
      const text = getVisibleTextFromNode(el);
      pushChunk(text, el);
      return;
    }

    // Generic container: walk childNodes in exact visible DOM order, grouping adjacent inline text
    let inlineBuffer = '';
    const flushInline = () => {
      if (isMeaningfulText(inlineBuffer)) {
        pushChunk(inlineBuffer, el);
      }
      inlineBuffer = '';
    };

    for (const child of Array.from(el.childNodes)) {
      if (child.nodeType === 3) {
        const val = normalizeWhitespace(child.nodeValue ?? '');
        if (val) {
          inlineBuffer = inlineBuffer ? `${inlineBuffer} ${val}` : val;
        }
        continue;
      }

      if (child.nodeType !== 1) continue;
      const childEl = child as Element;
      if (!isElementVisible(childEl)) continue;

      const childTag = childEl.tagName.toUpperCase();
      const isInlineSpan =
        (childTag === 'SPAN' ||
          childTag === 'STRONG' ||
          childTag === 'EM' ||
          childTag === 'B' ||
          childTag === 'I' ||
          childTag === 'SMALL' ||
          childTag === 'CODE' ||
          childTag === 'MARK' ||
          childTag === 'ABBR') &&
        !childEl.getAttribute('lang') &&
        !hasInteractiveOrBlockChildren(childEl);

      if (isInlineSpan) {
        visitedElements.add(childEl);
        const spanText = getVisibleTextFromNode(childEl);
        if (spanText) {
          const prevLower = inlineBuffer.trim().toLowerCase();
          const nextLower = spanText.trim().toLowerCase();
          if (prevLower !== nextLower && !prevLower.endsWith(` ${nextLower}`)) {
            inlineBuffer = inlineBuffer ? `${inlineBuffer} ${spanText}` : spanText;
          }
        }
        continue;
      }

      flushInline();
      walk(childEl);
    }

    flushInline();
  };

  walk(rootNode);
}

function deduplicateAndGroupSegments(chunks: RawChunk[]): PageReadSegment[] {
  const deduped: RawChunk[] = [];
  let prevKey = '';
  const seenShortBoilerplate = new Set<string>();

  for (const chunk of chunks) {
    const normalizedKey = chunk.text
      .toLowerCase()
      .replace(/[.,!?;:()'"“”‘’\s]+/g, ' ')
      .trim();
    if (!normalizedKey || normalizedKey === prevKey) continue;

    // Deduplicate repeated short badges/metadata labels across cards on the same page
    // while keeping distinct longer instructional sentences/paragraphs intact.
    if (normalizedKey.length <= 48 && seenShortBoilerplate.has(normalizedKey)) {
      continue;
    }
    if (normalizedKey.length <= 48) {
      seenShortBoilerplate.add(normalizedKey);
    }

    prevKey = normalizedKey;
    deduped.push(chunk);
  }

  // Group consecutive chunks that share the same effective language so TTS flows smoothly
  // while switching voice/pronunciation immediately whenever language changes.
  const segments: PageReadSegment[] = [];
  for (const chunk of deduped) {
    const last = segments[segments.length - 1];
    if (last && last.lang === chunk.lang) {
      last.text = `${last.text} ${chunk.text}`;
    } else {
      segments.push({ text: chunk.text, lang: chunk.lang });
    }
  }

  return segments;
}

/**
 * Extracts ONLY the important, visible, relevant content of the CURRENT PAGE
 * in logical reading order — skipping sidebars, navigation bars, footers,
 * decorative symbols, hidden elements, and repetitive UI chrome buttons.
 * Preserves per-element language tags so multilingual text is spoken naturally.
 */
export function extractPageReadSegments(options: ExtractOptions = {}): PageReadSegment[] {
  const defaultLang = normalizeLangTag(
    options.defaultLang ??
      (typeof document !== 'undefined' ? document.documentElement?.lang : undefined),
    'en-US'
  );

  const root: ParentNode | null =
    options.root ?? (typeof document !== 'undefined' ? document.body : null);
  if (!root) return [];

  const chunks: RawChunk[] = [];
  const visited = new Set<Element>();
  const consumedLabels = new Set<Element>();

  // 1. If an active modal dialog is open and visible, read ONLY that modal dialog
  // (avoids reading obscured background page content or global chrome).
  if (typeof root.querySelectorAll === 'function') {
    const modals = Array.from(root.querySelectorAll('[role="dialog"][aria-modal="true"]')).filter(
      (el) => isElementTreeVisible(el)
    );
    if (modals.length > 0) {
      const topModal = modals[modals.length - 1];
      const modalLabel = normalizeWhitespace(topModal.getAttribute('aria-label') ?? '');
      if (isMeaningfulText(modalLabel)) {
        chunks.push({
          text: ensureSentenceEnding(modalLabel),
          lang: detectTextLanguage(modalLabel, getEffectiveLang(topModal, defaultLang)),
        });
      }
      collectImportantChunksFromRoot(topModal, defaultLang, chunks, visited, consumedLabels, true);
      return deduplicateAndGroupSegments(chunks);
    }
  }

  // 2. Active page main content ONLY (never sidebar <aside>, top <header> chrome, <nav>, or <footer>)
  const mainEl =
    typeof root.querySelector === 'function'
      ? (root.querySelector('main#main-content') ?? root.querySelector('main'))
      : null;

  if (mainEl && isElementTreeVisible(mainEl)) {
    collectImportantChunksFromRoot(mainEl, defaultLang, chunks, visited, consumedLabels, false);
  } else if (
    (typeof Element !== 'undefined' && root instanceof Element) ||
    Boolean((root as Element).tagName)
  ) {
    collectImportantChunksFromRoot(
      root as Element,
      defaultLang,
      chunks,
      visited,
      consumedLabels,
      false
    );
  }

  return deduplicateAndGroupSegments(chunks);
}
