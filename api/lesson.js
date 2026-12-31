const fs = require('fs');
const path = require('path');
const { parseMd, prerenderedCode } = require('../site/lesson-markdown');
const { representation, quality, problem } = require('../lib/agent-http');
const { lessonDocumentSeo, seoTitleFor } = require('../lib/lesson-document');
const { cardTags, cardUrl, lessonCard } = require('../lib/og-cards');
const { readTranslationResult: readTranslationFromSource, TRANSLATION_LANGUAGES, isIndexedLanguage, translationsOf, lessonUrl, NATIVE_NAMES, RTL_LANGUAGES, OG_LOCALES } = require('../lib/lesson-translations');
const { phaseHubPath, phaseLabel, lessonCleanPath } = require('../lib/hub-routes');

const REPO_ROOT = path.join(__dirname, '..');
const ORIGIN = 'https://aiengineeringfromscratch.com';
const SEO_START = '<!-- AIFS:LESSON-SEO:START -->';
const SEO_END = '<!-- AIFS:LESSON-SEO:END -->';
const FALLBACK_START = '<!-- AIFS:LESSON-FALLBACK:START -->';
const FALLBACK_END = '<!-- AIFS:LESSON-FALLBACK:END -->';
const HUBS_START = '<!-- AIFS:LESSON-HUBS:START -->';
const HUBS_END = '<!-- AIFS:LESSON-HUBS:END -->';
const LESSON_QUERY_NAMES = new Set(['path', 'track', 'fromTrack', 'learningPath', 'lang', 'playground', 'ttsTest', 'legacy']);
const CLEAN_QUERY_NAMES = ['cleanPhase', 'cleanLesson'];
const CLEAN_SEGMENT = /^[a-z0-9][a-z0-9-]*$/;
const cleanLessonIndexes = new WeakMap();
const LEARNING_PATH_ALIASES = Object.freeze({
  'mcp-engineering': 'model-context-protocol',
});
const PAGE_CACHE = 'public, max-age=0, s-maxage=86400, must-revalidate';
const TRANSLATED_CACHE = 'public, max-age=0, s-maxage=86400, stale-while-revalidate=604800';
const RETRY_CACHE = 'public, max-age=0, s-maxage=300, must-revalidate';

let productionAssets;

function loadProductionAssets() {
  if (!productionAssets) {
    const manifest = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'site', 'lesson-seo.json'), 'utf8'));
    let lessonTerms = {};
    let cheatsheets = {};
    let practice = {};
    try {
      practice = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'site', 'practice-map.json'), 'utf8')).lessons || {};
    } catch (_) {}
    try {
      cheatsheets = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'site', 'cheatsheet-map.json'), 'utf8')).lessons || {};
    } catch (_) {}
    try {
      lessonTerms = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'site', 'lesson-terms.json'), 'utf8')).lessons || {};
    } catch (_) {}
    productionAssets = {
      template: fs.readFileSync(path.join(REPO_ROOT, 'site', 'lesson.html'), 'utf8'),
      manifest,
      lessonTerms,
      cheatsheets,
      practice,
      readMarkdown: function (lessonPath) {
        return fs.readFileSync(path.join(REPO_ROOT, lessonPath, 'docs', 'en.md'), 'utf8');
      },
      // Native-Spanish fork: the default served body is the local Spanish doc.
      readLocalMarkdown: function (lessonPath) {
        return fs.readFileSync(spanishDocPath(lessonPath), 'utf8');
      },
      readCode: function (lessonPath) {
        return JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'site', 'lesson-code', `${lessonPath}.json`), 'utf8')).blocks;
      },
      languageCodes: ['en'].concat(TRANSLATION_LANGUAGES),
    };
  }
  return productionAssets;
}

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function jsonForHtml(value) {
  return JSON.stringify(value)
    .replace(/&/g, '\\u0026')
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e');
}

function queryValue(req, name) {
  const direct = req.query && req.query[name];
  if (Array.isArray(direct)) return '';
  if (typeof direct === 'string') return direct;
  try {
    return new URL(req.url || '/', 'http://localhost').searchParams.get(name) || '';
  } catch (_) {
    return '';
  }
}

function queryNames(req) {
  const names = new Set();
  if (req.query && typeof req.query === 'object') {
    Object.keys(req.query).forEach(function (name) { names.add(name); });
  }
  try {
    new URL(req.url || '/', 'http://localhost').searchParams.forEach(function (_, name) {
      names.add(name);
    });
  } catch (_) {}
  return names;
}

function rawUrlQuery(req) {
  const requestUrl = typeof req.url === 'string' ? req.url : '';
  const queryIndex = requestUrl.indexOf('?');
  if (queryIndex < 0) return null;
  const fragmentIndex = requestUrl.indexOf('#', queryIndex);
  return requestUrl.slice(queryIndex + 1, fragmentIndex < 0 ? undefined : fragmentIndex);
}

function isLocalRequest(req) {
  const headers = req && req.headers && typeof req.headers === 'object' ? req.headers : {};
  const forwardedHost = String(headers['x-forwarded-host'] || '').split(',')[0].trim();
  const host = forwardedHost || String(headers.host || '').trim();
  try {
    const hostname = new URL(`http://${host || 'invalid'}`).hostname;
    return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
  } catch (_) {
    return false;
  }
}

function hasQuery(req, name) {
  return queryNames(req).has(name);
}

function requestPathname(req) {
  try {
    return new URL(req.url || '/', 'http://localhost').pathname;
  } catch (_) {
    return '';
  }
}

function cleanRequestPath(req) {
  const pathname = requestPathname(req);
  if (pathname === '/lesson' || pathname === '/lesson.html') return '';
  const direct = /^\/learn\/([a-z0-9][a-z0-9-]*)\/([a-z0-9][a-z0-9-]*)$/.exec(pathname);
  if (direct) return pathname;
  const phase = queryValue(req, 'cleanPhase');
  const lesson = queryValue(req, 'cleanLesson');
  return CLEAN_SEGMENT.test(phase) && CLEAN_SEGMENT.test(lesson) ? `/learn/${phase}/${lesson}` : '';
}

function lessonPathForCleanPath(manifest, cleanPath) {
  let index = cleanLessonIndexes.get(manifest);
  if (!index) {
    index = new Map();
    for (const lessonPath of Object.keys(manifest.lessons)) {
      const clean = lessonCleanPath(lessonPath);
      if (clean && !index.has(clean)) index.set(clean, lessonPath);
    }
    cleanLessonIndexes.set(manifest, index);
  }
  return index.get(cleanPath) || '';
}

function withoutCleanNames(query) {
  const params = new URLSearchParams(query);
  for (const name of CLEAN_QUERY_NAMES) params.delete(name);
  return params.toString();
}

function validLessonPath(value) {
  if (!value || value.includes('..') || value.includes('\\') || value.includes('\0')) return false;
  return /^(?:phases\/[a-z0-9][a-z0-9-]*\/[a-z0-9][a-z0-9-]*|certifications\/[a-z0-9][a-z0-9-]*\/lessons\/[a-z0-9][a-z0-9-]*)$/.test(value);
}

function validTrackId(value) {
  return /^[a-z0-9][a-z0-9-]*$/.test(value || '');
}

function validLanguageCode(value) {
  return /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(value || '');
}

function listedValue(values, value) {
  return Array.isArray(values) && values.includes(value);
}

function replaceMarkedRegion(template, start, end, content) {
  const startIndex = template.indexOf(start);
  const endIndex = template.indexOf(end);
  if (
    startIndex < 0 ||
    endIndex < startIndex ||
    template.indexOf(start, startIndex + start.length) >= 0 ||
    template.indexOf(end, endIndex + end.length) >= 0
  ) {
    throw new Error('template-markers');
  }
  const bodyStart = startIndex + start.length;
  return `${template.slice(0, bodyStart)}\n${content}\n  ${template.slice(endIndex)}`;
}

// Human labels of the lesson chrome. Spanish pages are the default in this fork;
// every other language, English included, keeps the original English strings.
const CHROME_EN = Object.freeze({
  languageNav: 'Read this lesson in another language',
  previous: '&larr; Previous',
  next: 'Next &rarr;',
  navLabel: 'Lesson navigation',
  certNav: 'Independent certification preparation',
  certTitle: 'Independent preparation',
  helper: 'This free lesson is part of the AI Engineering from Scratch curriculum. Read the full explanation, run the lesson code, and verify the result in the interactive reader or from the repository source.',
  catalogLink: 'Browse the complete course catalog',
  sourceLink: 'open this lesson on GitHub',
  hubNav: 'Phase and glossary links',
  home: 'Home',
  terms: 'Terms in this lesson:',
  cheatSheets: 'Cheat sheets:',
  practice: 'Practice this:',
});
const CHROME_ES = Object.freeze({
  languageNav: 'Leer esta lección en otro idioma',
  previous: '&larr; Anterior',
  next: 'Siguiente &rarr;',
  navLabel: 'Navegación de lecciones',
  certNav: 'Preparación independiente para la certificación',
  certTitle: 'Preparación independiente',
  helper: 'Esta lección gratuita forma parte del currículo de AI Engineering from Scratch. Lee la explicación completa, ejecuta el código de la lección y verifica el resultado en el lector interactivo o desde la fuente del repositorio.',
  catalogLink: 'Explora el catálogo completo del curso',
  sourceLink: 'abre esta lección en GitHub',
  hubNav: 'Enlaces de fase y glosario',
  home: 'Inicio',
  terms: 'Términos de esta lección:',
  cheatSheets: 'Hojas de referencia:',
  practice: 'Practica esto:',
});

function chrome(lang) {
  return lang === 'es' ? CHROME_ES : CHROME_EN;
}

function contextLabel(context) {
  if (!context || typeof context !== 'object') return 'AI Engineering from Scratch';
  if (context.kind === 'course' && context.phaseName) {
    return context.phaseId == null ? context.phaseName : phaseLabel(context.phaseId, context.phaseName);
  }
  if (context.kind === 'certification') return context.programName || 'Independent certification preparation';
  return 'AI Engineering from Scratch';
}

function lessonHeading(entry, manifest) {
  const lessons = manifest && manifest.lessons && typeof manifest.lessons === 'object'
    ? Object.values(manifest.lessons)
    : [];
  const matchingTitles = lessons.filter(function (candidate) {
    return candidate && candidate.title === entry.title;
  });
  if (matchingTitles.length < 2) return entry.title;

  const label = contextLabel(entry.context).replace(/^Phase \d+: /, '');
  const sameLabelCount = matchingTitles.filter(function (candidate) {
    return contextLabel(candidate.context).replace(/^Phase \d+: /, '') === label;
  }).length;
  if (sameLabelCount === 1) return `${entry.title} - ${label}`;

  const seoHeading = String(entry.seoTitle || '').replace(/ - AI Engineering from Scratch$/, '');
  if (seoHeading && seoHeading !== entry.title) return seoHeading;
  return `${entry.title} - ${entry.path}`;
}

function lessonReference(ref) {
  if (!ref || typeof ref !== 'object' || !validLessonPath(ref.path)) return null;
  return {
    path: ref.path,
    title: String(ref.title || ref.path.split('/').pop().replace(/^\d+-/, '').replace(/-/g, ' ')),
  };
}

function lessonAlternates(entry, lessonPath, defaultLang) {
  if (!entry.context || entry.context.kind !== 'course') return [];
  const english = lessonUrl(lessonPath);
  // The bare URL is the default reader page (Spanish in this fork). English is an
  // explicit reader contract, so it needs its own `?lang=en` alternate URL.
  const defaultEntry = defaultLang === 'en' ? { lang: 'en', href: english } : { lang: defaultLang || 'es', href: english };
  const englishUrl = explicitEnglishUrl(lessonPath);
  const englishEntry = defaultLang === 'en' ? null : { lang: 'en', href: englishUrl };
  const others = translationsOf(entry).filter(isIndexedLanguage)
    .filter(lang => lang !== defaultEntry.lang && lang !== 'en');
  return [defaultEntry, { lang: 'x-default', href: english }]
    .concat(englishEntry ? [englishEntry] : [])
    .concat(others.map(lang => ({ lang, href: lessonUrl(lessonPath, lang) })));
}

function readSafe(read, lessonPath) {
  if (typeof read !== 'function') return null;
  try {
    const markdown = read(lessonPath);
    return markdown.trim() ? markdown : null;
  } catch (_) {
    return null;
  }
}

function readEnglish(assets, lessonPath) {
  return readSafe(assets && assets.readMarkdown, lessonPath);
}

// Certification lessons ship their Spanish doc next to the source doc.
const CERTIFICATION_LESSON = /^certifications\/[a-z0-9][a-z0-9-]*\/lessons\/[a-z0-9][a-z0-9-]*$/;

function spanishDocPath(lessonPath) {
  if (CERTIFICATION_LESSON.test(lessonPath)) return path.join(REPO_ROOT, lessonPath, 'docs', 'es.md');
  return path.join(REPO_ROOT, 'site', 'i18n', 'es', lessonPath, 'docs', 'es.md');
}


// The bare lesson URL is the default (Spanish) page in this fork, so the
// explicit English reader contract keeps its own `lang=en` URL. lessonUrl()
// drops `en` by design, so the query is appended here.
function explicitEnglishUrl(lessonPath) {
  const base = lessonUrl(lessonPath);
  return base + (lessonCleanPath(lessonPath) ? '?' : '&') + 'lang=en';
}
// The local Spanish doc of this fork comes from the assets reader; production
// assets read it from disk, fixtures supply their own reader.
function readSpanish(assets, lessonPath) {
  return readSafe(assets && assets.readLocalMarkdown, lessonPath);
}

function pageInfo(entry, lessonPath, heading, lang, markdown, defaultLang) {
  const alternates = lessonAlternates(entry, lessonPath, defaultLang);
  const hub = phaseHubPath(lessonPath);
  // The English page shape belongs to the English-default page, not to `?lang=en`.
  if (lang === 'en' && defaultLang === 'en') {
    return {
      lang,
      defaultLang,
      heading,
      title: entry.seoTitle || `${entry.title} - AI Engineering from Scratch`,
      description: entry.description || entry.excerpt || 'A lesson from the AI Engineering from Scratch curriculum.',
      canonical: lessonUrl(lessonPath),
      alternates,
      hub,
    };
  }
  const document = lessonDocumentSeo(markdown, entry.title);
  const translatedHeading = document.title + (heading.startsWith(entry.title) ? heading.slice(entry.title.length) : '');
  const translated = lang !== defaultLang;
  return {
    lang,
    defaultLang,
    heading: translatedHeading,
    title: seoTitleFor(translatedHeading),
    description: document.description,
    // `?lang=en` is a reader contract, not the default page: it keeps its own URL.
    canonical: lang === 'en' ? explicitEnglishUrl(lessonPath) : lessonUrl(lessonPath, translated ? lang : undefined),
    original: translated ? lessonUrl(lessonPath) : '',
    alternates,
    hub,
  };
}

function lessonHead(entry, page) {
  const { canonical, title, description, heading } = page;
  const courseName = contextLabel(entry.context);
  const labels = chrome(page.lang);
  let breadcrumbParent = { name: page.lang === 'es' ? 'Catálogo del curso' : 'Course catalog', url: `${ORIGIN}/catalog.html` };
  if (entry.context && entry.context.kind === 'certification') breadcrumbParent = { name: page.lang === 'es' ? 'Certificaciones' : 'Certifications', url: `${ORIGIN}/certifications.html` };
  else if (page.hub) breadcrumbParent = { name: courseName, url: ORIGIN + page.hub };
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'LearningResource',
        name: heading,
        headline: heading,
        description,
        url: canonical,
        mainEntityOfPage: canonical,
        inLanguage: page.lang,
        ...(page.original ? { translationOfWork: { '@type': 'LearningResource', url: page.original } } : {}),
        isAccessibleForFree: true,
        ...(entry.learningResourceType ? { learningResourceType: entry.learningResourceType } : {}),
        ...(entry.timeRequired ? { timeRequired: entry.timeRequired } : {}),
        ...(page.lang === 'en' && /^\d{4}-\d{2}-\d{2}$/.test(entry.dateModified || '') ? { dateModified: entry.dateModified } : {}),
        ...(entry.teaches && page.lang === 'en' ? { teaches: entry.teaches } : {}),
        isPartOf: {
          '@type': 'Course',
          name: courseName,
          url: entry.context && entry.context.kind === 'certification'
            ? `${ORIGIN}/certifications.html`
            : ORIGIN,
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: labels.home, item: ORIGIN },
          { '@type': 'ListItem', position: 2, name: breadcrumbParent.name, item: breadcrumbParent.url },
          { '@type': 'ListItem', position: 3, name: heading, item: canonical },
        ],
      },
    ],
  };

  const card = lessonCard(entry, page.lang === 'es' ? 'en' : page.lang);
  return [
    `  <title>${escapeHtml(title)}</title>`,
    `  <meta name="description" content="${escapeHtml(description)}">`,
    `  <link rel="canonical" href="${escapeHtml(canonical)}">`,
    page.lang !== 'en' && page.lang !== 'es' && !isIndexedLanguage(page.lang) ? '  <meta name="robots" content="noindex">' : '',
    `  <meta property="og:title" content="${escapeHtml(title)}">`,
    `  <meta property="og:description" content="${escapeHtml(description)}">`,
    ...cardTags(cardUrl('lesson', entry.path, card, page.lang === 'es' ? 'en' : page.lang), card).map(tag => `  ${tag}`),
    `  <meta property="og:url" content="${escapeHtml(canonical)}">`,
    OG_LOCALES[page.lang] ? `  <meta property="og:locale" content="${escapeHtml(OG_LOCALES[page.lang])}">` : '',
    '  <meta property="og:type" content="article">',
    `  <meta name="twitter:title" content="${escapeHtml(title)}">`,
    `  <meta name="twitter:description" content="${escapeHtml(description)}">`,
    `  <script type="application/ld+json" id="lessonJsonLd">${jsonForHtml(jsonLd)}</script>`,
  ].concat(page.alternates.map(alternate => `  <link rel="alternate" hreflang="${escapeHtml(alternate.lang)}" href="${escapeHtml(alternate.href)}">`)).filter(Boolean).join('\n');
}

function lessonHref(ref, contextParams, defaultLang) {
  const params = new URLSearchParams();
  const cleanPath = lessonCleanPath(ref.path);
  if (!cleanPath) params.set('path', ref.path);
  for (const name of ['track', 'fromTrack', 'learningPath', 'lang']) {
    if (contextParams && contextParams[name]) params.set(name, contextParams[name]);
  }
  // On a Spanish-default page English keeps an explicit URL; the bare URL is Spanish.
  if (!params.has('lang') && defaultLang && defaultLang !== 'en') params.set('lang', defaultLang);
  const query = params.toString().replace(/&/g, '&amp;');
  return `${cleanPath || '/lesson'}${query ? `?${query}` : ''}`;
}

// Native-Spanish fork: `es` is the local doc, so it must not reach the network reader.
function readTranslationResult(lang, lessonPath) {
  if (lang === 'es') return Promise.resolve({ markdown: null, stale: false });
  return readTranslationFromSource(lang, lessonPath);
}

function readLessonCode(assets, lessonPath) {
  if (typeof assets.readCode !== 'function') return null;
  try {
    const blocks = assets.readCode(lessonPath);
    return blocks && typeof blocks === 'object' ? blocks : null;
  } catch (_) {
    return null;
  }
}

function renderBody(markdown, heading, blocks, spanishLessonPath) {
  if (!markdown) return null;
  return { markdown, html: `<h1>${escapeHtml(heading)}</h1>` + parseMd(markdown, { renderCode: prerenderedCode(blocks), spanishLessonPath }).replace(/<h1 id="[^"]*">[\s\S]*?<\/h1>/, '') };
}

function languageLinks(page, lessonPath, contextParams, defaultLang) {
  const languages = page.alternates.map(alternate => alternate.lang).filter(lang => lang !== 'x-default');
  if (languages.length < 2) return '';
  return `          <nav class="lesson-languages" aria-label="${chrome(page.lang).languageNav}">${languages.map(lang => {
    // The default reader has no lang parameter; every other language keeps its own.
    const href = lessonHref({ path: lessonPath }, Object.assign({}, contextParams, { lang: lang === defaultLang ? '' : lang }));
    const current = lang === page.lang ? ' aria-current="page"' : '';
    return `<a href="${href}" hreflang="${escapeHtml(lang)}" lang="${escapeHtml(lang)}"${current}>${escapeHtml(NATIVE_NAMES[lang] || lang)}</a>`;
  }).join(' ')}</nav>`;
}

function lessonFallback(entry, lessonPath, contextParams, page, body) {
  const heading = page.heading;
  const defaultLang = page.defaultLang || (page.lang === 'en' ? 'en' : 'es');
  const trackId = contextParams && contextParams.track;
  const trackNavigation = trackId && entry.navigationByTrack && entry.navigationByTrack[trackId];
  const navigation = trackNavigation || entry;
  const previous = lessonReference(navigation.previous);
  const next = lessonReference(navigation.next);
  const context = contextLabel(entry.context);
  const sourceUrl = typeof entry.sourceUrl === 'string' && /^https:\/\/github\.com\/[A-Za-z0-9-]+\/[A-Za-z0-9_.-]+\/(?:tree|blob)\/[^/?#]+\//.test(entry.sourceUrl)
    ? entry.sourceUrl
    : '';
  const links = [];
  const labels = chrome(page.lang);
  if (previous) links.push(`<a class="lesson-nav-btn prev" href="${lessonHref(previous, contextParams, defaultLang)}"><span class="nav-label">${labels.previous}</span><span class="nav-title">${escapeHtml(previous.title)}</span></a>`);
  if (next) links.push(`<a class="lesson-nav-btn next" href="${lessonHref(next, contextParams, defaultLang)}"><span class="nav-label">${labels.next}</span><span class="nav-title">${escapeHtml(next.title)}</span></a>`);
  const excerpt = entry.excerpt || entry.description;
  const certification = entry.context && entry.context.kind === 'certification';
  const disclaimer = certification ? (entry.context.disclaimer || '') : '';
  const summary = body ? [body.html] : [
    `          <h1>${escapeHtml(heading)}</h1>`,
    excerpt ? `          <p class="motto">${escapeHtml(excerpt)}</p>` : '',
    entry.description && entry.description !== excerpt ? `          <p>${escapeHtml(entry.description)}</p>` : '',
  ];
  const embedded = body && !certification
    ? `        <script type="application/json" id="lessonMarkdown">${jsonForHtml({ path: lessonPath, lang: page.lang, markdown: body.markdown })}</script>`
    : '';

  return [
    '        <article class="lesson-article lesson-seo-fallback" data-server-rendered="true">',
    `          <p class="lesson-meta-tag">${escapeHtml(context)}</p>`,
    disclaimer ? `          <aside class="cert-notice lesson-cert-notice" aria-label="${labels.certNav}"><strong>${labels.certTitle}</strong><p>${escapeHtml(disclaimer)}</p></aside>` : '',
    ...summary,
    `          <p>${labels.helper}</p>`,
    `          <p><a href="catalog.html">${labels.catalogLink}</a>` + (sourceUrl ? ` ${page.lang === 'es' ? 'o' : 'or'} <a href="${escapeHtml(sourceUrl)}">${labels.sourceLink}</a>` : '') + '.</p>',
    languageLinks(page, lessonPath, contextParams, defaultLang),
    links.length ? `          <nav class="lesson-nav-bottom" aria-label="${labels.navLabel}">${links.join('')}</nav>` : '',
    '        </article>',
    embedded,
  ].filter(Boolean).join('\n');
}

function sheetLinks(lessonPath, sheets, lang) {
  const list = sheets && Object.prototype.hasOwnProperty.call(sheets, lessonPath) && Array.isArray(sheets[lessonPath]) ? sheets[lessonPath] : [];
  const links = list
    .filter(item => item && typeof item.title === 'string' && /^\/cheatsheets\/[a-z0-9-]+$/.test(item.href || ''))
    .map(item => `<a href="${escapeHtml(item.href)}">${escapeHtml(item.title)}</a>`);
  return links.length ? `        <p class="lesson-hub-terms"><span>${chrome(lang).cheatSheets}</span> ${links.join(', ')}</p>` : '';
}

function practiceLinks(lessonPath, practice, lang) {
  const list = practice && Object.prototype.hasOwnProperty.call(practice, lessonPath) && Array.isArray(practice[lessonPath]) ? practice[lessonPath] : [];
  const links = list
    .filter(item => item && typeof item.title === 'string' && /^\/practice\/[a-z0-9-]+$/.test(item.href || ''))
    .map(item => `<a href="${escapeHtml(item.href)}">${escapeHtml(item.title)}</a>`);
  return links.length ? `        <p class="lesson-hub-terms lesson-practice"><span>${chrome(lang).practice}</span> ${links.join(', ')}</p>` : '';
}

function lessonHubLinks(entry, page, lessonTerms, sheets, practice) {
  // The hub block belongs to the default reader page only: on a Spanish-default
  // page that is Spanish, never the explicit `?lang=en` reader.
  if (!page.hub || page.lang !== page.defaultLang) return '';
  const terms = lessonTerms && Object.prototype.hasOwnProperty.call(lessonTerms, entry.path) && Array.isArray(lessonTerms[entry.path])
    ? lessonTerms[entry.path]
    : [];
  const links = terms
    .filter(item => item && typeof item.term === 'string' && /^\/glossary[/#][a-z0-9-]+$/.test(item.href || ''))
    .map(item => `<a href="${escapeHtml(item.href)}">${escapeHtml(item.term)}</a>`);
  const labels = chrome(page.lang);
  return [
    `      <nav class="lesson-hub-links" aria-label="${labels.hubNav}">`,
    `        <ol class="lesson-hub-trail"><li><a href="/">${labels.home}</a></li><li><a href="${escapeHtml(page.hub)}">${escapeHtml(contextLabel(entry.context))}</a></li><li aria-current="page">${escapeHtml(page.heading)}</li></ol>`,
    links.length ? `        <p class="lesson-hub-terms"><span>${labels.terms}</span> ${links.join(', ')}</p>` : '',
    sheetLinks(entry.path, sheets, page.lang),
    practiceLinks(entry.path, practice, page.lang),
    '      </nav>',
  ].filter(Boolean).join('\n');
}

function errorPage(title, message) {
  return `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><meta name="robots" content="noindex"><title>${escapeHtml(title)} - AI Engineering from Scratch</title></head><body><main><h1>${escapeHtml(title)}</h1><p>${escapeHtml(message)}</p><nav aria-label="Enlaces para continuar"><ul><li><a href="/catalog.html">Catálogo del curso</a></li><li><a href="/sitemap.xml">Mapa del sitio</a></li><li><a href="/llms.txt">Índice del currículo para agentes</a></li></ul></nav></main></body></html>`;
}

function send(res, method, status, body, cacheControl, type = 'text/html') {
  const payload = String(body || '');
  res.statusCode = status;
  res.setHeader('Content-Type', `${type}; charset=utf-8`);
  res.setHeader('Cache-Control', cacheControl);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Length', String(Buffer.byteLength(payload)));
  res.end(method === 'HEAD' ? '' : payload);
}

function normalizedLessonLocation(req, lessonPath, entry, assets, cleanRequest) {
  const params = new URLSearchParams();
  const cleanPath = lessonCleanPath(lessonPath);
  const certificationLesson = /^certifications\/[a-z0-9][a-z0-9-]*\/lessons\//.test(lessonPath);
  const navigationByTrack = entry.navigationByTrack && typeof entry.navigationByTrack === 'object'
    ? entry.navigationByTrack
    : {};
  let needsRedirect = hasQuery(req, 'legacy') || Array.from(queryNames(req)).some(function (name) {
    return !LESSON_QUERY_NAMES.has(name) && !(cleanRequest && CLEAN_QUERY_NAMES.includes(name));
  });
  if (cleanPath && !cleanRequest) needsRedirect = true;
  params.set('path', lessonPath);

  if (certificationLesson && hasQuery(req, 'track')) {
    const track = queryValue(req, 'track');
    if (validTrackId(track) && Object.prototype.hasOwnProperty.call(navigationByTrack, track)) {
      params.set('track', track);
    } else {
      needsRedirect = true;
    }
  } else if (hasQuery(req, 'track')) {
    needsRedirect = true;
  }

  let hasNavigationContext = params.has('track');
  if (!certificationLesson && hasQuery(req, 'learningPath')) {
    const requestedLearningPath = queryValue(req, 'learningPath');
    const learningPath = LEARNING_PATH_ALIASES[requestedLearningPath] || requestedLearningPath;
    if (validTrackId(learningPath) && listedValue(entry.learningPathIds, learningPath)) {
      params.set('learningPath', learningPath);
      hasNavigationContext = true;
      if (learningPath !== requestedLearningPath) needsRedirect = true;
    } else {
      needsRedirect = true;
    }
  } else if (certificationLesson && hasQuery(req, 'learningPath')) {
    needsRedirect = true;
  }

  if (!certificationLesson && hasQuery(req, 'fromTrack')) {
    const fromTrack = queryValue(req, 'fromTrack');
    if (!hasNavigationContext && validTrackId(fromTrack) && listedValue(entry.fromTrackIds, fromTrack)) {
      params.set('fromTrack', fromTrack);
      hasNavigationContext = true;
    } else {
      needsRedirect = true;
    }
  } else if (certificationLesson && hasQuery(req, 'fromTrack')) {
    needsRedirect = true;
  }

  if (hasQuery(req, 'lang')) {
    const lang = queryValue(req, 'lang');
    if (!certificationLesson && validLanguageCode(lang) && listedValue(assets.languageCodes, lang)) {
      params.set('lang', lang);
    } else {
      needsRedirect = true;
    }
  }

  if (hasQuery(req, 'playground')) {
    if (queryValue(req, 'playground') === '1') params.set('playground', '1');
    else needsRedirect = true;
  }

  if (hasQuery(req, 'ttsTest')) {
    if (isLocalRequest(req) && queryValue(req, 'ttsTest') === 'silent') {
      params.set('ttsTest', 'silent');
    } else {
      needsRedirect = true;
    }
  }

  const context = new URLSearchParams(params);
  context.delete('path');
  const contextQuery = context.toString();
  const requestQuery = rawUrlQuery(req);
  if (cleanRequest) {
    if (requestQuery !== null && withoutCleanNames(requestQuery) !== contextQuery) needsRedirect = true;
  } else if (requestQuery !== null && requestQuery !== params.toString()) {
    needsRedirect = true;
  }

  return {
    location: cleanPath ? `${cleanPath}${contextQuery ? `?${contextQuery}` : ''}` : `/lesson?${params.toString()}`,
    needsRedirect,
    params,
  };
}

function sendRedirect(res, method, location) {
  res.setHeader('Location', location);
  send(res, method, 308, '', PAGE_CACHE);
}

function localizedTemplate(template, lang) {
  if ((template.match(/<html\b/g) || []).length !== 1) throw new Error('template-html-lang');
  const opening = /<html\b[^>]*>/.exec(template)[0];
  const dir = RTL_LANGUAGES.has(lang) ? 'rtl' : 'ltr';
  const langAttribute = `lang="${escapeHtml(lang)}"`;
  // Keep the template's own `data-theme`; the served language gets `lang` then `dir`.
  const withLang = /\blang=/.test(opening)
    ? opening.replace(/\blang="[^"]*"/, langAttribute)
    : opening.replace('>', ` ${langAttribute}>`);
  const withDir = /\sdir=/.test(withLang)
    ? withLang.replace(/\sdir="[^"]*"/, ` dir="${dir}"`)
    : withLang.replace(langAttribute, `${langAttribute} dir="${dir}"`);
  return template.replace(opening, withDir);
}

function sendUnavailable(res, method) {
  send(res, method, 500, errorPage('Lección no disponible', 'No se pudo generar la página de la lección. Mientras se restablece, puedes seguir desde el catálogo del curso.'), 'no-store');
}

function createHandler(options) {
  const loadAssets = options && typeof options.loadAssets === 'function'
    ? options.loadAssets
    : loadProductionAssets;
  const readTranslation = options && typeof options.readTranslation === 'function'
    ? options.readTranslation
    : readTranslationResult;
  return function lessonHandler(req, res) {
    const method = String(req.method || 'GET').toUpperCase();
    if (method !== 'GET' && method !== 'HEAD') {
      res.setHeader('Allow', 'GET, HEAD');
      send(res, method, 405, errorPage('Método no permitido', 'Usa GET o HEAD para consultar las lecciones.'), 'no-store');
      return;
    }

    const cleanRequest = cleanRequestPath(req);
    const queryPath = queryValue(req, 'path');
    if (!cleanRequest && !validLessonPath(queryPath)) {
      send(res, method, 404, errorPage('Lección no encontrada', 'Esta ruta no existe. Consulta el catálogo, el mapa del sitio o el índice del currículo para agentes.'), 'no-store');
      return;
    }
    try {
      const assets = loadAssets();
      const template = assets && assets.template;
      const manifest = assets && assets.manifest;
      if (typeof template !== 'string') throw new Error('template-shape');
      if (!manifest || !manifest.lessons || typeof manifest.lessons !== 'object') throw new Error('manifest-shape');
      const lessonPath = cleanRequest ? lessonPathForCleanPath(manifest, cleanRequest) : queryPath;
      const entry = Object.prototype.hasOwnProperty.call(manifest.lessons, lessonPath)
        ? manifest.lessons[lessonPath]
        : null;
      if (!entry || entry.path !== lessonPath || !entry.title) {
        send(res, method, 404, errorPage('Lección no encontrada', 'Esta ruta no forma parte del currículo actual. Consulta el catálogo, el mapa del sitio o el índice del currículo para agentes.'), 'no-store');
        return;
      }
      const normalized = normalizedLessonLocation(req, lessonPath, entry, assets, Boolean(cleanRequest));
      if (normalized.needsRedirect) {
        res.setHeader('Location', normalized.location);
        send(res, method, 308, '', PAGE_CACHE);
        return;
      }
      const contextParams = {};
      for (const name of ['track', 'fromTrack', 'learningPath', 'lang']) {
        if (normalized.params.has(name)) contextParams[name] = normalized.params.get(name);
      }
      const heading = lessonHeading(entry, manifest);
      // Native-Spanish fork: the default body is the local Spanish doc when present;
      // `?lang=en` serves the English source and `?lang=<code>` the published translation.
      const spanish = readSpanish(assets, lessonPath);
      const english = readEnglish(assets, lessonPath);
      const defaultLang = spanish ? 'es' : 'en';
      const lang = contextParams.lang;
      const local = spanish || english;
      const accept = req.headers && req.headers.accept;
      const markdownRequested = representation(accept) === 'text/markdown';
      const respond = function (markdown, servedLang, cacheControl) {
        if (markdownRequested && markdown) {
          res.setHeader('Vary', 'Accept, Accept-Encoding');
          res.setHeader('Content-Language', servedLang);
          send(res, method, 200, markdown, cacheControl, 'text/markdown');
          return;
        }
        if (markdownRequested && !quality(accept, 'text/html')) {
          res.setHeader('Vary', 'Accept, Accept-Encoding');
          problem({ method }, res, 406, 'representation_not_supported', 'Esta lección no tiene un archivo Markdown. Solicita text/html.');
          return;
        }
        const page = pageInfo(entry, lessonPath, heading, servedLang, markdown, defaultLang);
        const body = renderBody(markdown, page.heading, readLessonCode(assets, lessonPath), servedLang === 'es' ? lessonPath : null);
        let html = replaceMarkedRegion(localizedTemplate(template, servedLang), SEO_START, SEO_END, lessonHead(entry, page));
        html = replaceMarkedRegion(html, FALLBACK_START, FALLBACK_END, lessonFallback(entry, lessonPath, contextParams, page, body));
        html = replaceMarkedRegion(html, HUBS_START, HUBS_END, lessonHubLinks(entry, page, assets.lessonTerms, assets.cheatsheets, assets.practice));
        if (cleanRequest) html = html.replace('<head>', `<head>\n  <base href="/">\n  <meta name="aifs-lesson-path" content="${escapeHtml(lessonPath)}">`);
        res.setHeader('Vary', 'Accept, Accept-Encoding');
        res.setHeader('Content-Language', servedLang);
        send(res, method, 200, html, cacheControl);
      };
      const defaultBody = spanish || english;
      // `?lang=en` on a lesson without a published translation still asks for English.
      if (lang === 'en' && english) {
        respond(english, 'en', PAGE_CACHE);
        return;
      }
      if (!translationsOf(entry).includes(lang)) {
        respond(defaultBody, defaultLang, PAGE_CACHE);
        return;
      }
      return Promise.resolve()
        .then(function () { return readTranslation(lang, lessonPath); })
        .then(function (translation) { return translation; }, function () { return null; })
        .then(function (translation) {
          const markdown = translation && typeof translation === 'object' ? translation.markdown : translation;
          if (typeof markdown === 'string' && markdown.trim() && markdown !== local) respond(markdown, lang, translation.stale ? RETRY_CACHE : TRANSLATED_CACHE);
          else respond(defaultBody, defaultLang, RETRY_CACHE);
        })
        .catch(function () { sendUnavailable(res, method); });
    } catch (_) {
      sendUnavailable(res, method);
    }
  };
}

module.exports = createHandler();
module.exports.createHandler = createHandler;
module.exports.validLessonPath = validLessonPath;
module.exports.validTrackId = validTrackId;
module.exports.lessonHeading = lessonHeading;
module.exports.loadProductionAssets = loadProductionAssets;
