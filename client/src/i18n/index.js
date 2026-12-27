import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import ar from './ar.json';
import fr from './fr.json';
import en from './en.json';
import { setPageDirection } from '../direction';

const STORAGE_KEY = 'language';
const resources = {
    ar: { translation: ar },
    fr: { translation: fr },
    en: { translation: en }
};

export let stylesReady;

// Arabic is written right to left, so the page direction follows the language
i18n.on('languageChanged', (language) => {
    document.documentElement.lang = language;
    stylesReady = setPageDirection(i18n.dir(language));
    localStorage.setItem(STORAGE_KEY, language);
});

const savedLanguage = localStorage.getItem(STORAGE_KEY);

i18n.use(initReactI18next).init({
    resources,
    lng: savedLanguage in resources ? savedLanguage : 'ar', // Default language
    fallbackLng: 'ar',
    interpolation: { escapeValue: false }
});

export default i18n;
