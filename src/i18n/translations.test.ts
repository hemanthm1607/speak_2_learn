import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getAllTranslationKeys,
  getTextDirection,
  isRtlLanguage,
  SUPPORTED_I18N_LOCALES,
  translate,
  TRANSLATIONS,
} from './translations.ts';
import { DEFAULT_SETTINGS } from '../store/storage.ts';

test('All 8 supported locales exist and provide 100% non-empty coverage of every translation key', () => {
  const allKeys = getAllTranslationKeys();
  assert.ok(allKeys.length >= 100, `Expected at least 100 i18n keys, got ${allKeys.length}`);
  assert.equal(SUPPORTED_I18N_LOCALES.length, 8);

  for (const locale of SUPPORTED_I18N_LOCALES) {
    const dict = TRANSLATIONS[locale];
    assert.ok(dict, `Missing dictionary for locale ${locale}`);
    for (const key of allKeys) {
      const value = dict[key];
      assert.equal(typeof value, 'string', `Missing key ${key} in ${locale}`);
      assert.ok(value.trim().length > 0, `Empty value for ${key} in ${locale}`);
    }
  }
});

test('Tamil, Hindi, and Arabic translations are authentically localized and distinct from English', () => {
  const sampleKeys = [
    'nav.home',
    'nav.tutor',
    'nav.explore',
    'nav.settings',
    'voice.ready',
    'voice.listening',
    'voice.understanding',
    'voice.speaking',
    'errors.htmlResponse',
    'settings.title',
  ] as const;

  for (const key of sampleKeys) {
    const en = translate('en-US', key);
    const ta = translate('ta-IN', key);
    const hi = translate('hi-IN', key);
    const ar = translate('ar-SA', key);

    assert.notEqual(ta, en, `Tamil key ${key} should differ from English`);
    assert.notEqual(hi, en, `Hindi key ${key} should differ from English`);
    assert.notEqual(ar, en, `Arabic key ${key} should differ from English`);
  }

  // Spot-check Tamil UI authenticity
  assert.equal(translate('ta-IN', 'nav.home'), 'முகப்பு');
  assert.equal(translate('ta-IN', 'nav.settings'), 'அமைப்புகள்');
  assert.equal(translate('ta-IN', 'voice.ready'), 'பேச அழுத்தவும்.');
  assert.equal(translate('ta-IN', 'voice.listening'), 'நான் கவனிக்கிறேன்.');
});

test('Arabic uses RTL direction while all other 7 languages use LTR', () => {
  assert.equal(isRtlLanguage('ar-SA'), true);
  assert.equal(isRtlLanguage('ar'), true);
  assert.equal(getTextDirection('ar-SA'), 'rtl');

  for (const locale of SUPPORTED_I18N_LOCALES.filter((l) => l !== 'ar-SA')) {
    assert.equal(isRtlLanguage(locale), false, `${locale} should not be RTL`);
    assert.equal(getTextDirection(locale), 'ltr', `${locale} should be LTR`);
  }
});

test('Interpolation variables replace cleanly and unknown locales fall back to English', () => {
  assert.equal(
    translate('en-US', 'explore.score', { correct: 4, total: 5 }),
    'Score: 4 / 5'
  );
  assert.equal(
    translate('ta-IN', 'learning.savedConcepts', { count: 3 }),
    'சேமித்த கருத்துகள் (3)'
  );
  assert.equal(
    translate('zz-ZZ', 'nav.settings'),
    translate('en-US', 'nav.settings')
  );
  assert.equal(
    translate(undefined, 'voice.ready'),
    'Tap to speak.'
  );
});

test('All 5 language settings in DEFAULT_SETTINGS are independent fields', () => {
  assert.equal(DEFAULT_SETTINGS.interfaceLanguage, 'en-US');
  assert.equal(DEFAULT_SETTINGS.explanationLanguage, 'en-US');
  assert.equal(DEFAULT_SETTINGS.learningLanguage, null);
  assert.equal(DEFAULT_SETTINGS.recognitionLanguage, 'en-US');
  assert.equal(DEFAULT_SETTINGS.tutorVoiceLanguage, 'en-US');
  assert.equal(DEFAULT_SETTINGS.preferLocalDemoMode, false);

  // Changing explanationLanguage must not alter interfaceLanguage
  const updated = {
    ...DEFAULT_SETTINGS,
    explanationLanguage: 'ta-IN',
  };
  assert.equal(updated.interfaceLanguage, 'en-US');
  assert.equal(updated.explanationLanguage, 'ta-IN');
});
