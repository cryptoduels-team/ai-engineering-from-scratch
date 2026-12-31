const fs = require('node:fs');
const path = require('node:path');
const { TRANSLATION_LANGUAGES, isTranslationLanguage, translationsOf, canTranslate, lessonUrl, translationSourceUrl, readTranslationResult: readTranslationFromSource } = require('./lesson-translations');

const ORIGIN = 'https://aiengineeringfromscratch.com';
const PAGES = {
  '/': 'index.html', '/about': 'about.html', '/catalog': 'catalog.html',
  '/glossary': 'glossary.html', '/roadmap': 'roadmap.html',
  '/developer': 'developer.html', '/developers': 'developer.html', '/docs': 'developer.html',
  '/api': 'developer.html', '/contact': 'contact.html', '/privacy': 'privacy.html',
  '/sponsors': 'sponsors.html', '/projects': 'projects.html',
  '/learning-paths': 'learning-paths.html', '/certifications': 'certifications.html',
};
for (const filename of Object.values(PAGES)) PAGES['/' + filename] = filename;

let resources;
function loadResources() {
  if (!resources) resources = JSON.parse(fs.readFileSync(path.join(__dirname, '../generated/agent-content.json'), 'utf8'));
  return resources;
}

class InputError extends Error {}
function validateSearch(args = {}) {
  if (!args || typeof args !== 'object' || Array.isArray(args)) throw new InputError('Los argumentos de búsqueda deben formar un objeto.');
  if (Object.keys(args).some(key => !['q', 'kind', 'limit', 'offset'].includes(key))) throw new InputError('Los argumentos de búsqueda admitidos son q, kind, limit y offset.');
  const { q = '', kind = 'all', limit = 10, offset = 0 } = args;
  if (typeof q !== 'string' || q.length > 200) throw new InputError('q debe ser una cadena de hasta 200 caracteres.');
  if (!['all', 'lesson', 'project'].includes(kind)) throw new InputError('kind debe ser all, lesson o project.');
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw new InputError('limit debe ser un entero entre 1 y 50.');
  if (!Number.isInteger(offset) || offset < 0 || offset > 10000) throw new InputError('offset debe ser un entero entre 0 y 10000.');
  return { q, kind, limit, offset };
}

function metadata({ markdown, spanish, ...entry }) {
  return spanish ? { ...entry, sourceUrl: spanish.sourceUrl } : entry;
}

function search(args, entries = loadResources()) {
  const { q, kind, limit, offset } = validateSearch(args);
  const words = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matches = entries.filter(entry => {
    if (kind !== 'all' && entry.kind !== kind) return false;
    const text = `${entry.title} ${entry.description} ${entry.path}`.toLowerCase();
    return words.every(word => text.includes(word));
  });
  const items = matches.slice(offset, offset + limit).map(metadata);
  return { items, total: matches.length, offset, limit, nextOffset: offset + items.length < matches.length ? offset + items.length : null };
}

function readResource(resourcePath, entries = loadResources()) {
  if (typeof resourcePath !== 'string' || !resourcePath || resourcePath.length > 240) throw new InputError('path debe ser una ruta de recurso obtenida en la búsqueda, de entre 1 y 240 caracteres.');
  return entries.find(entry => entry.path === resourcePath) || null;
}

const staleResources = new WeakSet();
function isStaleResource(entry) { return staleResources.has(entry); }

async function readTranslatedResource(resourcePath, lang, { read = readResource, readTranslation = readTranslationFromSource } = {}) {
  if (lang !== undefined && lang !== 'en' && !isTranslationLanguage(lang)) throw new InputError(`lang debe ser en o uno de estos códigos: ${TRANSLATION_LANGUAGES.join(', ')}.`);
  const record = read(resourcePath);
  if (!record) return record;
  const { spanish, ...source } = record;
  const entry = spanish ? source : record;
  if (spanish && (lang === undefined || lang === 'es')) return { ...entry, ...spanish, lang: 'es' };
  if (lang === undefined || lang === 'en') return entry;
  if (!translationsOf(entry).includes(lang) || !canTranslate(lang, entry.path)) return null;
  const result = await readTranslation(lang, entry.path);
  const markdown = result && typeof result === 'object' ? result.markdown : result;
  if (typeof markdown !== 'string') throw new Error('translation-unavailable');
  const translated = { ...entry, lang, url: lessonUrl(entry.path, lang), sourceUrl: translationSourceUrl(lang, entry.path), markdown };
  if (result && result.stale) staleResources.add(translated);
  return translated;
}

module.exports = { ORIGIN, PAGES, InputError, validateSearch, search, readResource, readTranslatedResource, isStaleResource };
