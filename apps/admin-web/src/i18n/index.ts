import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en/common.json';
import fr from './locales/fr/common.json';
import { DEFAULT_LANGUAGE, detectLanguage, type Language } from './detect';

const STORAGE_KEY = 'lutiano.language';

function remembered(): string | null {
  try { return localStorage.getItem(STORAGE_KEY); } catch { return null; }
}

/** The language to show for this person: the saved account choice first, then this browser, then the browser's languages. */
export function resolveLanguage(account?: string | null): Language {
  return detectLanguage({ account, stored: remembered(), browser: navigator.languages });
}

/** Switches the whole page to a language, the document language and the page title. Does not save anything. */
export function applyLanguage(lang: Language) {
  void i18n.changeLanguage(lang);
  document.documentElement.lang = lang;
  document.title = i18n.getFixedT(lang)('app.title');
}

/** The person chose a language: remember it in this browser and apply it. */
export function chooseLanguage(lang: Language) {
  try { localStorage.setItem(STORAGE_KEY, lang); } catch { /* storage unavailable: the choice applies for this visit only */ }
  applyLanguage(lang);
}

void i18n.use(initReactI18next).init({
  resources: { en: { common: en }, fr: { common: fr } },
  lng: resolveLanguage(),
  fallbackLng: DEFAULT_LANGUAGE,
  defaultNS: 'common',
  ns: ['common'],
  interpolation: { escapeValue: false },
});
document.documentElement.lang = i18n.language;
document.title = i18n.t('app.title');

/** The locale used to format dates in the language the page is shown in. */
export const dateLocale = () => (i18n.language === 'fr' ? 'fr-FR' : 'en-GB');

export default i18n;
