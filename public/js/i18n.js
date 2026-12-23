import { CA_DICT } from './i18nCa.js';
import { ES_DICT } from './i18nEs.js';

export const DICTIONARIES = {
  ca: CA_DICT,
  es: ES_DICT
};

const OBRA_STATUS_ES = {
  'en execució': 'En ejecución',
  'en execucio': 'En ejecución',
  aturada: 'Detenida',
  finalitzada: 'Finalizada'
};

export function translateObraStatus(status, lang) {
  if (!status || lang !== 'es') {
    return status || '';
  }
  return OBRA_STATUS_ES[String(status).trim().toLowerCase()] || status;
}

export function getPublisherName(lang, key, fallback) {
  const dict = DICTIONARIES[lang] || DICTIONARIES.ca;
  return dict.sourcePublishers?.[key] || fallback || '';
}

export function t(lang, key) {
  const dict = DICTIONARIES[lang] || DICTIONARIES.ca;
  return dict[key] ?? DICTIONARIES.ca[key] ?? key;
}

export function applyStaticTranslations(lang) {
  const dict = DICTIONARIES[lang] || DICTIONARIES.ca;
  document.documentElement.lang = lang === 'es' ? 'es' : 'ca';

  for (const el of document.querySelectorAll('[data-i18n]')) {
    const key = el.getAttribute('data-i18n');
    if (key && dict[key]) {
      el.textContent = dict[key];
    }
  }
  for (const el of document.querySelectorAll('[data-i18n-placeholder]')) {
    const key = el.getAttribute('data-i18n-placeholder');
    if (key && dict[key]) {
      el.setAttribute('placeholder', dict[key]);
    }
  }
}
