import { api } from './api';

// The document-type catalogue (Passport, DL, PUC…) rarely changes, so fetch it once
// per app run and keep it in memory. Every screen that needs it calls loadTypes().
let cache = null;
let pending = null;

export async function loadTypes() {
  if (cache) return cache;
  if (!pending) {
    pending = api('/document-types')
      .then(({ data }) => {
        cache = data;
        return data;
      })
      .finally(() => {
        pending = null;
      });
  }
  return pending;
}

/** Pick the right language from a { en, hi } pair, falling back to English */
export const tr = (pair, lang) => (pair ? pair[lang] || pair.en || '' : '');

/** The name to show for a document: its own title, else the type's name */
export function docName(doc, types, lang) {
  if (doc.title) return doc.title;
  const type = types?.find((x) => x.key === doc.type);
  return type ? tr(type.name, lang) : doc.type;
}

// One emoji-free colour per category, for the little icon square on document rows
export const CATEGORY_TONE = { identity: '#2563EB', vehicle: '#EA580C', insurance: '#7C3AED', travel: '#0891B2', property: '#CA8A04', other: '#475569' };