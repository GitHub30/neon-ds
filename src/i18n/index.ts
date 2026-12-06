import type { LangCode, TranslationSchema } from './types';
import { ja } from './ja';

const LOADED: Partial<Record<LangCode, TranslationSchema>> = { ja };

const OG_LOCALES: Record<LangCode, string> = {
  ja: 'ja_JP',
  en: 'en_US',
  zh: 'zh_CN',
  ko: 'ko_KR',
  vi: 'vi_VN'
};

const STORAGE_KEY = 'neon-ds-lang';

export function isValidLang(value: string | null | undefined): value is LangCode {
  return value === 'ja' || value === 'en' || value === 'zh' || value === 'ko' || value === 'vi';
}

export const LANG_NATIVE_NAMES: Record<LangCode, string> = {
  ja: '日本語',
  en: 'English',
  zh: '中文',
  ko: '한국어',
  vi: 'Tiếng Việt'
};

export async function ensureLangLoaded(lang: LangCode): Promise<TranslationSchema> {
  const existing = LOADED[lang];
  if (existing) return existing;

  let dict: TranslationSchema;
  switch (lang) {
    case 'en':
      dict = (await import('./en')).en;
      break;
    case 'zh':
      dict = (await import('./zh')).zh;
      break;
    case 'ko':
      dict = (await import('./ko')).ko;
      break;
    case 'vi':
      dict = (await import('./vi')).vi;
      break;
    case 'ja':
    default:
      dict = ja;
      break;
  }
  LOADED[lang] = dict;
  return dict;
}

/** Prefetch remaining language packs lazily when the user interacts with the language switcher. */
export function prefetchAllLangs(): void {
  for (const code of ['en', 'zh', 'ko', 'vi'] as const) {
    if (!LOADED[code]) {
      void ensureLangLoaded(code).catch(() => {
        // Ignore transient network failures; SW precaches all locale chunks for offline use
      });
    }
  }
}

export function getTranslation(lang: LangCode): TranslationSchema {
  return LOADED[lang] || ja;
}

export function detectInitialLang(): LangCode {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const urlLang = params.get('lang');
    if (isValidLang(urlLang)) return urlLang;

    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (isValidLang(saved)) return saved;
    } catch {
      // ignore storage errors
    }
  }
  return 'ja';
}

export function saveLang(lang: LangCode): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // ignore storage errors
  }
}

export function applyLangMeta(lang: LangCode): void {
  const dict = getTranslation(lang);
  document.documentElement.lang = dict.meta.htmlLang;
  document.title = dict.meta.title;

  const descEl = document.querySelector('meta[name="description"]');
  if (descEl) descEl.setAttribute('content', dict.meta.description);

  const ogTitle = document.querySelector('meta[property="og:title"]');
  if (ogTitle) ogTitle.setAttribute('content', dict.meta.title);

  const ogDesc = document.querySelector('meta[property="og:description"]');
  if (ogDesc) ogDesc.setAttribute('content', dict.meta.description);

  const ogLocale = document.querySelector('meta[property="og:locale"]');
  if (ogLocale) ogLocale.setAttribute('content', OG_LOCALES[lang]);

  const twTitle = document.querySelector('meta[name="twitter:title"]');
  if (twTitle) twTitle.setAttribute('content', dict.meta.title);

  const twDesc = document.querySelector('meta[name="twitter:description"]');
  if (twDesc) twDesc.setAttribute('content', dict.meta.description);
}

export { FLAG_SVGS, LANG_ORDER } from './flags';
export type { LangCode, LessonId, VehicleId, LandmarkId, TranslationSchema } from './types';
