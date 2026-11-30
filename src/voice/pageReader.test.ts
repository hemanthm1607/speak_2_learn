import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { detectTextLanguage, extractPageReadSegments } from './pageReader.ts';

interface MockNode {
  nodeType: number;
  nodeValue?: string | null;
  tagName?: string;
  parentElement: MockElement | null;
  childNodes: MockNode[];
  children: MockElement[];
}

class MockElement implements MockNode {
  readonly nodeType = 1;
  readonly tagName: string;
  parentElement: MockElement | null = null;
  childNodes: MockNode[] = [];
  children: MockElement[] = [];
  private readonly attrs = new Map<string, string>();
  value = '';
  checked = false;
  selectedIndex = 0;

  constructor(
    tagName: string,
    attrs: Record<string, string> = {},
    children: Array<MockElement | string> = []
  ) {
    this.tagName = tagName.toUpperCase();
    for (const [k, v] of Object.entries(attrs)) {
      this.attrs.set(k.toLowerCase(), v);
    }
    if (attrs.value !== undefined) {
      this.value = attrs.value;
    }
    if ('checked' in attrs) {
      this.checked = true;
    }
    for (const child of children) {
      this.append(child);
    }
  }

  get classList() {
    const tokens = (this.attrs.get('class') ?? '').split(/\s+/).filter(Boolean);
    return {
      contains: (token: string) => tokens.includes(token),
    };
  }

  get textContent(): string {
    return this.childNodes
      .map((c) => (c.nodeType === 3 ? (c.nodeValue ?? '') : (c as MockElement).textContent))
      .join('');
  }

  get options(): MockElement[] {
    return this.querySelectorAll('option');
  }

  append(child: MockElement | string): void {
    if (typeof child === 'string') {
      this.childNodes.push({
        nodeType: 3,
        nodeValue: child,
        parentElement: this,
        childNodes: [],
        children: [],
      });
    } else {
      child.parentElement = this;
      this.childNodes.push(child);
      this.children.push(child);
    }
  }

  getAttribute(name: string): string | null {
    return this.attrs.get(name.toLowerCase()) ?? null;
  }

  hasAttribute(name: string): boolean {
    return this.attrs.has(name.toLowerCase());
  }

  setAttribute(name: string, value: string): void {
    this.attrs.set(name.toLowerCase(), value);
  }

  contains(other: MockElement | null): boolean {
    let curr = other;
    while (curr) {
      if (curr === this) return true;
      curr = curr.parentElement;
    }
    return false;
  }

  private matchesSimpleSelector(selector: string): boolean {
    const s = selector.trim();
    if (s === 'main#main-content') {
      return this.tagName === 'MAIN' && this.getAttribute('id') === 'main-content';
    }
    if (s === '[role="dialog"][aria-modal="true"]') {
      return this.getAttribute('role') === 'dialog' && this.getAttribute('aria-modal') === 'true';
    }
    if (s === 'option[selected]') {
      return this.tagName === 'OPTION' && this.hasAttribute('selected');
    }
    const labelFor = s.match(/^label\[for="(.+)"\]$/);
    if (labelFor) {
      return this.tagName === 'LABEL' && this.getAttribute('for') === labelFor[1];
    }
    return this.tagName.toLowerCase() === s.toLowerCase();
  }

  querySelectorAll(selectorList: string): MockElement[] {
    const selectors = selectorList.split(',').map((s) => s.trim());
    const found: MockElement[] = [];
    const visit = (el: MockElement) => {
      for (const child of el.children) {
        if (selectors.some((sel) => child.matchesSimpleSelector(sel))) {
          found.push(child);
        }
        visit(child);
      }
    };
    visit(this);
    return found;
  }

  querySelector(selectorList: string): MockElement | null {
    return this.querySelectorAll(selectorList)[0] ?? null;
  }
}

function el(
  tag: string,
  attrs: Record<string, string> = {},
  children: Array<MockElement | string> = []
): MockElement {
  return new MockElement(tag, attrs, children);
}

describe('Page Reader — Important Current-Page Content Extraction', () => {
  it('1. Reads ONLY important content from <main> and excludes sidebar, header, nav, footer, hidden elements, and generic chrome buttons', () => {
    const body = el('body', {}, [
      el('header', {}, [el('span', {}, ['Speak2Learn Mobile Header']), el('button', {}, ['Menu'])]),
      el('aside', {}, [
        el('nav', { 'aria-label': 'Primary Navigation' }, [
          el('a', { href: '#home' }, ['Home']),
          el('a', { href: '#tutor' }, ['AI Tutor']),
          el('a', { href: '#blint' }, ['Blind Mode']),
          el('a', { href: '#settings' }, ['Settings']),
        ]),
      ]),
      el('main', { id: 'main-content' }, [
        el('h1', {}, ['Explore Learning']),
        el('p', {}, ['Choose a subject to start an interactive voice lesson.']),
        el('div', {}, [
          el('input', { type: 'search', placeholder: 'Search topics...' }),
          el('button', {}, ['Save Concept']),
          el('button', {}, ['Replay']),
        ]),
        el('article', {}, [
          el('h2', {}, ['Physics Fundamentals']),
          el('p', {}, ['Gravity is the natural force that pulls objects with mass toward each other.']),
          el('span', { 'aria-hidden': 'true' }, ['• • •']),
          el('p', { hidden: '' }, ['This hidden note must never be read.']),
          el('p', { style: 'display: none' }, ['This display-none paragraph must never be read.']),
          el('div', { 'data-page-reader-ignore': 'true' }, ['Ignored floating widget chrome']),
        ]),
      ]),
      el('footer', {}, [el('p', {}, ['Copyright Speak2Learn Footer Link'])]),
      el('div', { 'data-page-reader-ignore': 'true' }, [
        el('button', {}, ['Read This Page']),
        el('button', {}, ['Ready']),
      ]),
    ]);

    const segments = extractPageReadSegments({
      root: body as unknown as ParentNode,
      defaultLang: 'en-US',
    });

    const combined = segments.map((s) => s.text).join(' ');
    assert.match(combined, /Explore Learning/);
    assert.match(combined, /Choose a subject to start an interactive voice lesson/);
    assert.match(combined, /Physics Fundamentals/);
    assert.match(combined, /Gravity is the natural force/);

    // Must EXCLUDE sidebar, header, footer, hidden elements, ignored floating UI, and generic action buttons
    assert.doesNotMatch(combined, /Speak2Learn Mobile Header/);
    assert.doesNotMatch(combined, /Primary Navigation/);
    assert.doesNotMatch(combined, /Blind Mode/);
    assert.doesNotMatch(combined, /Copyright Speak2Learn Footer Link/);
    assert.doesNotMatch(combined, /This hidden note must never be read/);
    assert.doesNotMatch(combined, /This display-none paragraph must never be read/);
    assert.doesNotMatch(combined, /Ignored floating widget chrome/);
    assert.doesNotMatch(combined, /Save Concept/);
    assert.doesNotMatch(combined, /Replay/);
    assert.doesNotMatch(combined, /Read This Page/);
    assert.doesNotMatch(combined, /Search topics/);
  });

  it('2. Reads clickable content cards (headings + descriptions inside buttons) without reading repetitive badge chrome', () => {
    const body = el('body', {}, [
      el('main', { id: 'main-content' }, [
        el('h1', {}, ['Home Dashboard']),
        el('button', {}, [
          el('h2', {}, ['Blind Mode']),
          el('p', {}, ['Hands-free voice studio for distraction-free learning.']),
        ]),
        el('div', {}, [el('span', {}, ['Beginner']), el('span', {}, ['Beginner'])]),
      ]),
    ]);

    const segments = extractPageReadSegments({
      root: body as unknown as ParentNode,
      defaultLang: 'en-US',
    });

    const combined = segments.map((s) => s.text).join(' ');
    assert.match(combined, /Home Dashboard/);
    assert.match(combined, /Blind Mode/);
    assert.match(combined, /Hands-free voice studio for distraction-free learning/);
    // Duplicate short badge "Beginner" should only appear once
    const beginnerMatches = combined.match(/Beginner/g) ?? [];
    assert.equal(beginnerMatches.length, 1);
  });

  it('3. Reads updated dynamic DOM content and never truncates long pages', () => {
    const longParagraphs = Array.from({ length: 18 }, (_, i) =>
      el('p', {}, [
        `Section ${i + 1}: Detailed scientific explanation describing how cellular respiration converts glucose and oxygen into usable ATP energy for living organisms.`,
      ])
    );
    const main = el('main', { id: 'main-content' }, [
      el('h1', {}, ['Biology Deep Dive']),
      ...longParagraphs,
    ]);
    const body = el('body', {}, [main]);

    const segs1 = extractPageReadSegments({
      root: body as unknown as ParentNode,
      defaultLang: 'en-US',
    });
    const text1 = segs1.map((s) => s.text).join(' ');
    assert.ok(text1.length > 2200, `Expected full long text (>2200 chars), got ${text1.length}`);
    assert.match(text1, /Section 1:/);
    assert.match(text1, /Section 18:/);

    // Dynamic update: append new paragraph
    main.append(el('p', {}, ['Dynamic update: Photosynthesis stores solar energy in glucose bonds.']));
    const segs2 = extractPageReadSegments({
      root: body as unknown as ParentNode,
      defaultLang: 'en-US',
    });
    const text2 = segs2.map((s) => s.text).join(' ');
    assert.match(text2, /Dynamic update: Photosynthesis stores solar energy/);
  });

  it('4. Detects multilingual scripts and preserves per-element lang attributes', () => {
    assert.equal(detectTextLanguage('தமிழ் மொழி கற்றல்', 'en-US'), 'ta-IN');
    assert.equal(detectTextLanguage('भौतिकी विज्ञान', 'en-US'), 'hi-IN');
    assert.equal(detectTextLanguage('こんにちは', 'en-US'), 'ja-JP');
    assert.equal(detectTextLanguage('مرحبا بالعالم', 'en-US'), 'ar-SA');

    const body = el('body', {}, [
      el('main', { id: 'main-content' }, [
        el('h1', {}, ['Welcome to Speak2Learn']),
        el('p', {}, ['ஈர்ப்பு விசை என்பது நிறை கொண்ட பொருட்களை ஈர்க்கும் இயற்கை விசை.']),
        el('p', { lang: 'es-ES' }, ['Hola, bienvenido a tu clase de ciencias.']),
      ]),
    ]);

    const segments = extractPageReadSegments({
      root: body as unknown as ParentNode,
      defaultLang: 'en-US',
    });

    assert.equal(segments.length, 3);
    assert.equal(segments[0].lang, 'en-US');
    assert.equal(segments[1].lang, 'ta-IN');
    assert.equal(segments[2].lang, 'es-ES');
  });

  it('5. When an active modal dialog (e.g., quiz) is open, reads ONLY the modal dialog including quiz choices while skipping Close/Next chrome', () => {
    const body = el('body', {}, [
      el('main', { id: 'main-content' }, [
        el('h1', {}, ['Background Page Heading Should Not Be Read']),
      ]),
      el('div', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Physics Practice Quiz' }, [
        el('h2', {}, ['Question 1 of 3']),
        el('p', {}, ['What force keeps planets in orbit around the Sun?']),
        el('button', {}, ['A. Gravity']),
        el('button', {}, ['B. Friction']),
        el('button', {}, ['Close']),
        el('button', {}, ['Next Question']),
      ]),
    ]);

    const segments = extractPageReadSegments({
      root: body as unknown as ParentNode,
      defaultLang: 'en-US',
    });
    const combined = segments.map((s) => s.text).join(' ');

    assert.match(combined, /Physics Practice Quiz/);
    assert.match(combined, /Question 1 of 3/);
    assert.match(combined, /What force keeps planets in orbit/);
    assert.match(combined, /A\. Gravity/);
    assert.match(combined, /B\. Friction/);
    assert.doesNotMatch(combined, /Background Page Heading Should Not Be Read/);
    assert.doesNotMatch(combined, /\bClose\b/);
    assert.doesNotMatch(combined, /Next Question/);
  });
});
