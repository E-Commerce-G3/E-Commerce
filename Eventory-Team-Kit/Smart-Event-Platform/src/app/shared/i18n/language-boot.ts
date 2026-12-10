// Brief 31: runs before Angular starts. With a language other than English chosen it sets <html lang dir>,
// loads that language's font and dictionary (lazy chunks, so English visitors download none of it) and starts
// the translator before the first render, so the page never flashes English. Changing the language reloads the page.
import type { Dictionary } from './translator';

export const LOCALE_KEY = 'eventory.locale';
export type LanguageCode = 'en' | 'ar' | 'ru';

interface LanguageSetup {
  dir: 'ltr' | 'rtl';
  /** Google Fonts stylesheet for the script, if the site fonts don't cover it. */
  font?: string;
  dictionary: () => Promise<Dictionary>;
}

const SETUP: Record<Exclude<LanguageCode, 'en'>, LanguageSetup> = {
  ar: {
    dir: 'rtl',
    font: 'https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700&display=swap',
    dictionary: () => import('./ar-dictionary'),
  },
  // Open Sans (already loaded) covers Cyrillic; the theme swaps Poppins for it under :lang(ru).
  ru: { dir: 'ltr', dictionary: () => import('./ru-dictionary') },
};

export function savedLanguage(): LanguageCode {
  try {
    const code = JSON.parse(localStorage.getItem(LOCALE_KEY) ?? '{}').language;
    return code === 'ar' || code === 'ru' ? code : 'en';
  } catch {
    return 'en';
  }
}

export async function startLanguage(): Promise<void> {
  const code = savedLanguage();
  if (code === 'en') return;
  const setup = SETUP[code];
  const html = document.documentElement;
  html.lang = code;
  html.dir = setup.dir;
  if (setup.font) {
    const font = document.createElement('link');
    font.rel = 'stylesheet';
    font.href = setup.font;
    document.head.appendChild(font);
  }
  try {
    const [{ startTranslator }, dict] = await Promise.all([import('./translator'), setup.dictionary()]);
    startTranslator(document.documentElement, dict);
  } catch {
    // The translation couldn't load (offline?): show the English site the right way round.
    html.lang = 'en';
    html.dir = 'ltr';
  }
}
