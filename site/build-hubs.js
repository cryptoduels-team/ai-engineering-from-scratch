'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { plainMarkdown, truncateText, normalizeWhitespace, wordCount } = require('../lib/lesson-document');
const { phaseSlug, phasePath, phaseLabel, termPath, glossaryLookupKey } = require('../lib/hub-routes');
const { versionHtml } = require('./version-assets');

const ORIGIN = 'https://aiengineeringfromscratch.com';
const REPO_ROOT = path.resolve(__dirname, '..');
const GLOSSARY_SOURCE = 'https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/glossary/terms.md';
const MIN_TERM_WORDS = 35;
const MAX_COVERED_LESSONS = 8;
const CORE_TERMS = 20;
const FONT_LINK = 'https://fonts.googleapis.com/css2?family=VT323&family=Source+Serif+4:ital,opsz,wght@0,8..60,400..700;1,8..60,400..700&family=JetBrains+Mono:wght@400;500;700&display=swap';
const THEME_SCRIPT = "(function(){var r=document.documentElement,s='';try{s=localStorage.getItem('theme')||'';}catch(_){}r.setAttribute('data-theme',s||(window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'));function i(){var e=document.getElementById('themeIcon');if(e)e.textContent=r.getAttribute('data-theme')==='light'?'N':'D';}document.addEventListener('DOMContentLoaded',function(){i();var b=document.getElementById('themeToggle');if(b)b.addEventListener('click',function(){var n=r.getAttribute('data-theme')==='light'?'dark':'light';r.setAttribute('data-theme',n);try{localStorage.setItem('theme',n);}catch(_){}i();});});})();";
const GITHUB_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.4 3-.405 1.02.005 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg>';
const SITE_HEADER = `<header class="site-header"><div class="header-inner"><a href="/" class="logo"><span class="logo-icon" aria-hidden="true"></span> AI / FROM SCRATCH</a><nav class="header-nav"><a href="/#contents">Contenido</a><a href="/catalog">Catálogo</a><a href="/roadmap">Hoja de ruta</a><a href="/glossary">Glosario</a><a href="/about">Acerca de</a><a href="https://github.com/rohitg00/ai-engineering-from-scratch" target="_blank" rel="noopener" class="header-github">${GITHUB_ICON}<span class="star-count" data-loading="true" aria-label="Estrellas en GitHub">…</span></a></nav><button class="theme-toggle" id="themeToggle" aria-label="Cambiar tema" type="button"><span class="theme-icon" id="themeIcon">N</span></button></div></header>`;
const HEAD_ASSETS = '<link rel="stylesheet" href="/style.css">\n<link rel="stylesheet" href="/hubs.css">';
const BODY_ASSETS = '<script src="/header.js" defer></script>';
const EXPLORE_LINKS = [
  ['/catalog', 'Catálogo de lecciones'], ['/roadmap', 'Hoja de ruta'], ['/learning-paths', 'Rutas de aprendizaje'], ['/projects', 'Proyectos'],
  ['/manuals', 'Manuales'], ['/cheatsheets', 'Hojas de referencia'], ['/practice', 'Práctica'], ['/interviews', 'Entrevistas'], ['/certifications', 'Preparación de certificaciones'], ['/glossary', 'Glosario'],
  ['/about', 'Acerca de'], ['/developer', 'Documentación para desarrolladores'], ['/sponsors', 'Patrocina el proyecto'],
];

const PHASE_HEADLINES = {
  'setup-and-tooling': 'Configura tu entorno de IA',
  'math-foundations': 'Matemáticas para IA',
  'ml-fundamentals': 'Aprendizaje automático desde cero',
  'deep-learning-core': 'Aprendizaje profundo desde cero',
  'computer-vision': 'Visión por computadora desde cero',
  'nlp-foundations-to-advanced': 'Aprende PLN desde cero',
  'speech-and-audio': 'Aprende IA de voz y audio desde cero',
  'transformers-deep-dive': 'Aprende transformers desde cero',
  'generative-ai': 'Aprende IA generativa desde cero',
  'reinforcement-learning': 'Aprendizaje por refuerzo desde cero',
  'llms-from-scratch': 'Construye un LLM desde cero',
  'llm-engineering': 'Aprende ingeniería de LLM',
  'multimodal-ai': 'Aprende IA multimodal desde cero',
  'tools-and-protocols': 'Llamadas a herramientas y MCP',
  'agent-engineering': 'Construye agentes de IA desde cero',
  'autonomous-systems': 'Aprende sistemas de IA autónomos',
  'multi-agent-and-swarms': 'Aprende sistemas multiagente',
  'infrastructure-and-production': 'Infraestructura y servicio de LLM',
  'ethics-safety-alignment': 'Ética, seguridad y alineación de IA',
  'capstone-projects': 'Proyectos finales de IA',
};

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function jsonForHtml(value) {
  return JSON.stringify(value).replace(/&/g, '\\u0026').replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
}

function count(value, singular, plural = `${singular}s`) {
  return `${value} ${value === 1 ? singular : plural}`;
}

function shortName(term) {
  return term.replace(/\s*\([^)]*\)/g, '').trim();
}

function categoryHref(category) {
  return `/glossary?category=${category.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}`;
}

function listText(items) {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} y ${items[items.length - 1]}`;
}

function phaseLinks(phases) {
  return {
    text: listText(phases.map(phase => phase.label)),
    html: listText(phases.map(phase => `<a href="${phase.href}">${escapeHtml(phase.label)}</a>`)),
  };
}

function clipSentences(text, max) {
  const value = normalizeWhitespace(text);
  if (value.length <= max) return value;
  let out = '';
  for (const sentence of value.split(/(?<=[.!?])\s+/)) {
    const next = out ? `${out} ${sentence}` : sentence;
    if (next.length > max) break;
    out = next;
  }
  return out.length >= max * 0.6 ? out : truncateText(value, max);
}

function isPlural(name) {
  const base = shortName(name);
  if (/\s(?:&|and)\s/.test(base)) return true;
  if (/\s(?:of|for)\s/.test(base)) return false;
  return /[a-z]s$/i.test(base) && !/(?:ss|us|is|as)$/i.test(base);
}

function hoursText(minutes) {
  return minutes < 90 ? `unos ${minutes} minutos` : `unas ${Math.round(minutes / 60)} horas`;
}

function lessonNoun(total) {
  return count(total, 'lección', 'lecciones');
}

function lessonTypeText(types) {
  if (types.length === 1) return `, todas de tipo ${types[0][0]}`;
  if (types.length > 1) return `: ${listText(types.map(([type, value]) => count(value, `lección de tipo ${type}`, `lecciones de tipo ${type}`)))}`;
  return '';
}


function markdownBlocks(markdown) {
  const blocks = [];
  let lines = [];
  let fenced = false;
  const flush = () => {
    if (lines.length) blocks.push(lines.join('\n'));
    lines = [];
  };
  for (const line of String(markdown).split(/\r?\n/)) {
    if (/^\s*```/.test(line)) {
      if (!fenced) flush();
      lines.push(line);
      if (fenced) flush();
      fenced = !fenced;
    } else if (fenced || line.trim()) {
      lines.push(line);
    } else {
      flush();
    }
  }
  flush();
  return blocks;
}

function standaloneText(markdown) {
  return plainMarkdown(markdown).split(/(?<=[.!?])\s+/).filter(sentence => !/\b(?:below|above)\b/i.test(sentence)).join(' ');
}

function phaseGuide(directory, root) {
  const guide = { lede: '', intro: [], prerequisites: '', start: null, command: '', record: '' };
  let markdown;
  try {
    markdown = fs.readFileSync(path.join(root, 'phases', directory, 'README.md'), 'utf8');
  } catch (_) {
    return guide;
  }
  let section = 'intro';
  for (const block of markdownBlocks(markdown)) {
    if (/^#\s/.test(block) || block.startsWith('|')) continue;
    if (/^##\s/.test(block)) {
      section = /(?:start this phase|empieza esta fase)/i.test(block) ? 'start' : 'other';
      continue;
    }
    if (block.startsWith('>')) {
      if (!guide.lede) guide.lede = plainMarkdown(block.replace(/^>\s?/gm, ''));
      continue;
    }
    if (block.startsWith('```')) {
      if (section === 'start' && !guide.command) guide.command = block.replace(/^\s*```[^\n]*\n?/, '').replace(/\n?\s*```\s*$/, '').trim();
      continue;
    }
    const label = /^\*\*([^*]+):\*\*\s*/.exec(block);
    if (section === 'intro') {
      const paragraph = standaloneText(block);
      if (!label && paragraph) guide.intro.push(paragraph);
    } else if (section === 'start' && label && /^(?:prerequisites|prerrequisitos)$/i.test(label[1])) {
      guide.prerequisites = standaloneText(block.slice(label[0].length));
    } else if (section === 'start' && label && !guide.start) {
      const link = /\[([^\]]+)\]\(([^)\s]+)\)/.exec(block);
      if (link && !/^[a-z]+:/i.test(link[2])) {
        guide.start = { label: label[1], path: `phases/${directory}/${link[2].replace(/^\.\//, '').replace(/\/+$/, '')}` };
      }
    } else if (section === 'start' && /^(?:Keep|Conserva)\b/.test(block)) {
      guide.record = plainMarkdown(block);
    }
  }
  return guide;
}

function buildPhaseModels(phases, prerequisites, lessonManifest, minutes, root, englishByPath = {}) {
  const models = [];
  for (const phase of phases) {
    const label = phaseLabel(phase.id, phase.name);
    const lessons = [];
    let directory = '';
    for (const lesson of phase.lessons) {
      const match = /(phases\/([^/]+)\/([^/]+))\/?$/.exec(lesson.url || '');
      const entry = match && lessonManifest.lessons[match[1]];
      if (!entry || !entry.context || entry.context.kind !== 'course') continue;
      directory = match[2];
      lessons.push({
        path: match[1],
        url: entry.canonicalUrl,
        href: entry.canonicalUrl.slice(ORIGIN.length),
        number: (/^(\d+)-/.exec(match[3]) || [])[1] || String(lessons.length + 1).padStart(2, '0'),
        title: entry.title,
        summary: clipSentences(entry.excerpt || lesson.summary || entry.description, 200),
        headings: lesson.keywords || '',
        english: englishByPath[match[1]] || null,
        type: lesson.type || '',
        languages: String(lesson.lang || '').split(',').map(value => value.trim()).filter(value => value && value !== '—'),
        minutes: minutes[match[1]] || 0,
        phaseId: phase.id,
        phaseLabel: label,
      });
    }
    if (!lessons.length) continue;
    const slug = phaseSlug(directory);
    const guide = phaseGuide(directory, root);
    const start = guide.start && lessons.find(lesson => lesson.path === guide.start.path);
    guide.start = start ? { label: guide.start.label, lesson: start } : null;
    const total = lessons.reduce((sum, lesson) => sum + lesson.minutes, 0);
    models.push({
      id: phase.id,
      name: phase.name,
      label,
      number: label.split(':')[0],
      lede: guide.lede || phase.desc || '',
      slug,
      href: phasePath(slug),
      headline: `${PHASE_HEADLINES[slug] || phase.name}: ${count(lessons.length, 'lección gratuita', 'lecciones gratuitas')}`,
      lessons,
      minutes: total,
      hours: total ? Math.max(1, Math.round(total / 60)) : 0,
      guide,
      prerequisiteIds: (prerequisites && prerequisites[phase.id]) || [],
      terms: [],
    });
  }
  const byId = new Map(models.map(model => [model.id, model]));
  models.forEach((model, index) => {
    model.before = model.prerequisiteIds.map(id => byId.get(id)).filter(Boolean);
    model.after = models.filter(other => other.prerequisiteIds.includes(model.id));
    model.previous = models[index - 1] || null;
    model.next = models[index + 1] || null;
  });
  return models;
}

function isAcronym(name) {
  return /^[A-Z][A-Za-z0-9]*$/.test(name) && (name.match(/[A-Z]/g) || []).length >= 2;
}

function namePatterns(term, isOtherTerm) {
  const names = new Set();
  const inner = (/\(([^)]+)\)/.exec(term.term) || [])[1];
  for (const name of [shortName(term.term), isOtherTerm(inner) ? '' : inner, ...term.aliases]) {
    const value = String(name || '').trim();
    if (value.length > 2) names.add(value);
  }
  return [...names].map(name => {
    const source = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    return new RegExp(`(?:^|[^A-Za-z0-9-])${source}(?:e?s)?(?![A-Za-z0-9-])`, isAcronym(name) ? '' : 'i');
  });
}

function termSkipReason(term) {
  if (!term.whyItMatters && !term.example && !term.confusion) {
    return 'only a definition; no "Why it matters", "In practice" or "Common confusion" field';
  }
  const words = wordCount([term.means, term.whyItMatters, term.example, term.confusion, term.whyCalled].join(' '));
  return words < MIN_TERM_WORDS ? `${words} words of explanation; a page needs at least ${MIN_TERM_WORDS}` : '';
}

function buildTermModels(glossary, phaseModels) {
  const lessons = phaseModels.flatMap(phase => phase.lessons);
  const lessonByPath = new Map(lessons.map(lesson => [lesson.path, lesson]));
  const phaseById = new Map(phaseModels.map(phase => [phase.id, phase]));
  const models = glossary.map(term => {
    const skipReason = termSkipReason(term);
    return {
      term,
      slug: term.slug,
      page: !skipReason,
      skipReason,
      href: skipReason ? `/glossary#${term.slug}` : termPath(term.slug),
      blurb: clipSentences(term.means, 140),
      learn: [],
      titled: [],
      mentioned: [],
      related: [],
      phases: [],
      taughtIn: [],
      coveredIn: [],
    };
  });
  const byKey = new Map();
  for (const model of models) {
    byKey.set(glossaryLookupKey(model.term.term), model);
    for (const alias of model.term.aliases) byKey.set(glossaryLookupKey(alias), model);
  }
  for (const model of models) {
    for (const link of model.term.lessons) {
      const match = /phases\/[^/?#]+\/[^/?#]+/.exec(link.url);
      const lesson = match && lessonByPath.get(match[0]);
      if (lesson && !model.learn.includes(lesson)) model.learn.push(lesson);
    }
    const patterns = namePatterns(model.term, name => byKey.has(glossaryLookupKey(name)) && byKey.get(glossaryLookupKey(name)) !== model);
    const names = field => lessons.filter(lesson => !model.learn.includes(lesson) && patterns.some(pattern => pattern.test(lesson[field])));
    const englishNames = field => lessons.filter(lesson => !model.learn.includes(lesson) && !model.titled.includes(lesson)
      && patterns.some(pattern => pattern.test((lesson.english && lesson.english[field]) || '')));
    model.titled = names('title').concat(englishNames('title')).filter((lesson, index, list) => list.indexOf(lesson) === index);
    model.mentioned = names('headings')
      .concat(englishNames('headings'))
      .concat(englishNames('keywords'))
      .filter((lesson, index, list) => list.indexOf(lesson) === index && !model.titled.includes(lesson));
    for (const name of model.term.related) {
      const related = byKey.get(glossaryLookupKey(name));
      if (!related) throw new Error(`Glossary term "${model.term.term}" has an unresolved related term "${name}"`);
      if (related !== model && !model.related.includes(related)) model.related.push(related);
    }
    const phasesOf = list => [...new Set(list.map(lesson => lesson.phaseId))].map(id => phaseById.get(id)).sort((a, b) => a.id - b.id);
    model.taughtIn = phasesOf(model.learn);
    model.coveredIn = phasesOf(model.titled.concat(model.mentioned)).filter(phase => !model.taughtIn.includes(phase));
    model.phases = model.taughtIn.concat(model.coveredIn).sort((a, b) => a.id - b.id);
    for (const phase of model.phases) phase.terms.push(model);
  }
  for (const model of models) {
    for (const other of model.related) if (!other.related.includes(model)) other.related.push(model);
  }
  for (const phase of phaseModels) phase.terms.sort((a, b) => a.term.term.localeCompare(b.term.term, 'en'));
  return models;
}

function lessonTermMap(termModels) {
  const map = {};
  for (const model of termModels) {
    for (const lesson of model.learn.concat(model.titled)) {
      (map[lesson.path] = map[lesson.path] || []).push({ term: model.term.term, href: model.href });
    }
  }
  for (const list of Object.values(map)) list.sort((a, b) => a.term.localeCompare(b.term, 'en'));
  return map;
}

function termTitle(term) {
  const suffixes = [];
  if (term.example && term.confusion) suffixes.push('Definición, ejemplos y confusión habitual');
  if (term.example) suffixes.push('Definición y ejemplos');
  if (term.confusion) suffixes.push('Definición y confusión habitual');
  suffixes.push('Definición');
  for (const name of [term.term, shortName(term.term)]) {
    for (const suffix of suffixes) {
      const title = `${name}: ${suffix}`;
      if (title.length <= 60) return title;
    }
  }
  return truncateText(`${shortName(term.term)}: Definición`, 60);
}

const CATEGORY_ES = {
  'Math & training': 'Matemáticas y entrenamiento',
  'Models & inference': 'Modelos e inferencia',
  'Data & representations': 'Datos y representaciones',
  'Retrieval & generation': 'Recuperación y generación',
  'Prompting & context': 'Prompts y contexto',
  'Agents & tools': 'Agentes y herramientas',
  'Evaluation & safety': 'Evaluación y seguridad',
  'AI-native development': 'Desarrollo nativo de IA',
  'Infrastructure & serving': 'Infraestructura y serving',
  'Reliability & operations': 'Fiabilidad y operaciones',
  'Security & governance': 'Seguridad y gobernanza',
  'Multimodal systems': 'Sistemas multimodales',
};
const categoryEs = (category) => CATEGORY_ES[category] || category;

function termQuestions(term) {
  const questions = [{ id: 'definition', question: `¿Qué es ${term.term}?`, answer: term.means }];
  if (term.whyItMatters) questions.push({ id: 'why-it-matters', question: `¿Por qué importa ${term.term}?`, answer: term.whyItMatters });
  if (term.confusion) questions.push({ id: 'common-confusion', question: `¿Cuál es la confusión habitual sobre ${term.term}?`, answer: term.confusion });
  return questions;
}
function faqJsonLd(questions) {
  return {
    '@type': 'FAQPage',
    mainEntity: questions.map(item => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };
}

function breadcrumbJsonLd(items) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({ '@type': 'ListItem', position: index + 1, name: item.name, item: ORIGIN + item.href })),
  };
}

function breadcrumbHtml(items) {
  return `<nav class="hub-breadcrumb" aria-label="Ruta de navegación"><ol>${items.map((item, index) => index === items.length - 1
    ? `<li><span aria-current="page">${escapeHtml(item.name)}</span></li>`
    : `<li><a href="${escapeHtml(item.href)}">${escapeHtml(item.name)}</a></li>`).join('')}</ol></nav>`;
}

function coreTerms(termModels) {
  const degree = model => model.related.length * 2 + model.learn.length + model.titled.length + model.mentioned.length;
  return termModels.filter(model => model.page)
    .sort((a, b) => degree(b) - degree(a) || a.term.term.localeCompare(b.term.term, 'en'))
    .slice(0, CORE_TERMS)
    .sort((a, b) => a.term.term.localeCompare(b.term.term, 'en'));
}

function siteFooter(phaseModels, termModels, categories) {
  const column = (title, links) => `<nav class="hub-footer-column" aria-label="${escapeHtml(title)}"><p class="hub-label">${escapeHtml(title)}</p>`
    + `<ul>${links.map(([href, label]) => `<li><a href="${escapeHtml(href)}">${escapeHtml(label)}</a></li>`).join('')}</ul></nav>`;
  return '<footer class="site-footer hub-footer"><div class="container"><div class="hub-footer-grid">'
    + column('Fases del curso', phaseModels.map(phase => [phase.href, phase.label]))
    + column('Términos clave del glosario', coreTerms(termModels).map(model => [model.href, model.term.term]))
    + column('Glosario por área de aprendizaje', categories.map(category => [categoryHref(category), category]))
    + column('Explorar', EXPLORE_LINKS)
    + '</div><div class="footer-inner"><p>AI Engineering from Scratch · código abierto · gratis para siempre.</p>'
    + '<div class="footer-links"><a href="https://github.com/rohitg00/ai-engineering-from-scratch" target="_blank" rel="noopener">GitHub</a></div></div></div></footer>';
}

function pagerHtml(label, previous, next) {
  const links = [
    previous && `<a href="${escapeHtml(previous.href)}" rel="prev">← ${escapeHtml(previous.text)}</a>`,
    next && `<a href="${escapeHtml(next.href)}" rel="next">${escapeHtml(next.text)} →</a>`,
  ].filter(Boolean).join('');
  return links ? `<nav class="hub-pager" aria-label="${escapeHtml(label)}">${links}</nav>` : '';
}

function lessonItemHtml(lesson, withPhase) {
  const meta = withPhase
    ? [lesson.phaseLabel]
    : [lesson.type, lesson.languages.join(', '), lesson.minutes ? `~${lesson.minutes} min` : ''].filter(Boolean);
  return `<li>${withPhase ? '' : `<span class="hub-num" aria-hidden="true">${escapeHtml(lesson.number)}</span>`}<div><a href="${lesson.href}">${escapeHtml(lesson.title)}</a>`
    + `${lesson.summary ? `<p>${escapeHtml(lesson.summary)}</p>` : ''}<p class="hub-meta">${escapeHtml(meta.join(' · '))}</p></div></li>`;
}

function termItemHtml(model) {
  return `<li><a href="${escapeHtml(model.href)}">${escapeHtml(model.term.term)}</a><span>${escapeHtml(model.blurb)}</span></li>`;
}

function pageShell({ title, description, href, card, ogType, jsonLd, main }, context) {
  const canonical = ORIGIN + href;
  const image = `${ORIGIN}/og/${card}.png`;
  return `<!DOCTYPE html>
<html lang="es" data-theme="light">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<base href="/">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
<link rel="canonical" href="${canonical}">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:image" content="${image}">
<meta property="og:url" content="${canonical}">
<meta property="og:type" content="${ogType}">
<meta property="og:site_name" content="AI Engineering from Scratch">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escapeHtml(title)}">
<meta name="twitter:description" content="${escapeHtml(description)}">
<meta name="twitter:image" content="${image}">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="${FONT_LINK}" rel="stylesheet">
${context.headAssets}
<script>${THEME_SCRIPT}</script>
<script type="application/ld+json">${jsonForHtml({ '@context': 'https://schema.org', '@graph': jsonLd })}</script>
</head>
<body>
<a href="${href}#main" class="skip-link">Saltar al contenido</a>
${SITE_HEADER}
${main}
${context.footer}
${context.bodyAssets}
<script defer src="https://va.vercel-scripts.com/v1/script.js"></script>
</body>
</html>
`;
}

function termPage(model, context) {
  const { term } = model;
  const href = termPath(model.slug);
  const canonical = ORIGIN + href;
  const crumbs = [{ name: 'Inicio', href: '/' }, { name: 'Glosario', href: '/glossary' }, { name: term.term, href }];
  const questions = termQuestions(term);
  const answer = id => questions.find(item => item.id === id);
  const neighbor = offset => {
    const other = context.alphabetical[context.alphabetical.indexOf(model) + offset];
    return other && { href: other.href, text: other.term.term };
  };
  const sections = [];
  const section = (id, heading, body) => sections.push(`<section class="hub-section" aria-labelledby="${id}"><h2 id="${id}">${escapeHtml(heading)}</h2>${body}</section>`);
  if (answer('why-it-matters')) section('why-it-matters', answer('why-it-matters').question, `<p>${escapeHtml(term.whyItMatters)}</p>`);
  if (term.example) section('in-practice', `${term.term} en la práctica`, `<p>${escapeHtml(term.example)}</p>`);
  if (answer('common-confusion')) section('common-confusion', answer('common-confusion').question, `<p>${escapeHtml(term.confusion)}</p>`);
  if (term.whyCalled) section('name', `Por qué se llama ${term.term}?`, `<p>${escapeHtml(term.whyCalled)}</p>`);

  const learn = [];
  if (model.learn.length) learn.push(`<p class="hub-label">Empieza con</p><ul class="hub-lessons">${model.learn.map(lesson => lessonItemHtml(lesson, true)).join('')}</ul>`);
  const covered = model.titled.concat(model.mentioned);
  if (covered.length) {
    learn.push(`<p class="hub-label">Lecciones que nombran ${escapeHtml(term.term)} en un título o sección</p><ul class="hub-lessons">${covered.slice(0, MAX_COVERED_LESSONS).map(lesson => lessonItemHtml(lesson, true)).join('')}</ul>`);
  }
  if (model.taughtIn.length) learn.push(`<p>Se enseña en ${phaseLinks(model.taughtIn).html}.</p>`);
  if (model.coveredIn.length) learn.push(`<p>${model.taughtIn.length ? 'También se cubre' : 'Se cubre'} en ${phaseLinks(model.coveredIn).html}.</p>`);
  if (!model.phases.length) {
    learn.push(`<p>Aún no hay lecciones que enlacen este término. Busca en el <a href="/catalog?q=${encodeURIComponent(shortName(term.term))}">catálogo del curso</a>.</p>`);
  }
  section('learn', `Aprende ${term.term} en el curso`, learn.join(''));
  if (model.related.length) section('related', 'Términos relacionados', `<ul class="hub-terms">${model.related.map(termItemHtml).join('')}</ul>`);
  if (term.sources.length) {
    section('sources', 'Fuentes', `<ul class="hub-sources">${term.sources.map(source => `<li><a href="${escapeHtml(source.url)}" target="_blank" rel="noopener">${escapeHtml(source.label)}</a></li>`).join('')}</ul>`);
  }
  const peers = context.termModels.filter(other => other !== model && other.term.category === term.category);
  if (peers.length) {
    section('category', `Más términos en ${categoryEs(term.category)}`, `<ul class="hub-columns">${peers.map(peer => `<li><a href="${escapeHtml(peer.href)}">${escapeHtml(peer.term.term)}</a></li>`).join('')}</ul><p><a href="${categoryHref(term.category)}">Abre la lista de ${escapeHtml(categoryEs(term.category))} en el glosario</a></p>`);
  }

  const main = `<main id="main" class="hub-page"><div class="container hub-wrap">${breadcrumbHtml(crumbs)}`
    + `<header class="hub-hero"><p class="hub-kicker"><a href="${categoryHref(term.category)}">${escapeHtml(categoryEs(term.category))}</a> · Término del glosario</p>`
    + `<h1>${escapeHtml(questions[0].question)}</h1><p class="hub-lede">${escapeHtml(term.means)}</p>`
    + `${term.aliases.length ? `<p class="hub-aliases">También se llama ${escapeHtml(listText(term.aliases))}.</p>` : ''}`
    + `${term.says ? `<figure class="hub-says"><figcaption>Lo que se suele decir</figcaption><blockquote><p>“${escapeHtml(term.says)}”</p></blockquote></figure>` : ''}</header>`
    + sections.join('')
    + pagerHtml('Término del glosario anterior y siguiente', neighbor(-1), neighbor(1))
    + `<p class="hub-source">Esta entrada viene de <a href="${GLOSSARY_SOURCE}" target="_blank" rel="noopener">glossary/terms.md</a> en GitHub. <a href="/glossary">Explora los ${context.termModels.length} términos del glosario</a>.</p>`
    + '</div></main>';

  return pageShell({
    title: termTitle(term),
    description: clipSentences(term.means, 160),
    href,
    card: `term/${model.slug}`,
    ogType: 'article',
    jsonLd: [
      {
        '@type': 'DefinedTerm',
        '@id': `${canonical}#term`,
        name: term.term,
        ...(term.aliases.length ? { alternateName: term.aliases } : {}),
        description: term.means,
        url: canonical,
        inDefinedTermSet: { '@type': 'DefinedTermSet', '@id': `${ORIGIN}/glossary#terms`, name: 'Glosario de ingeniería de IA', url: `${ORIGIN}/glossary` },
      },
      breadcrumbJsonLd(crumbs),
      faqJsonLd(questions),
    ],
    main,
  }, context);
}

function phaseFacts(phase) {
  const types = new Map();
  const languages = new Map();
  for (const lesson of phase.lessons) {
    if (lesson.type) types.set(lesson.type, (types.get(lesson.type) || 0) + 1);
    for (const language of lesson.languages) languages.set(language, (languages.get(language) || 0) + 1);
  }
  return {
    types: [...types].sort((a, b) => b[1] - a[1]),
    languages: [...languages].sort((a, b) => b[1] - a[1]).map(([language]) => language),
  };
}

function phaseQuestions(phase, facts) {
  const total = phase.lessons.length;
  const typeText = lessonTypeText(facts.types);
  const languageText = facts.languages.length ? ` El código de las lecciones usa ${listText(facts.languages.slice(0, 4))}.` : '';
  const plain = text => ({ answer: text, html: escapeHtml(text) });
  const questions = [{ question: `¿Cuántas lecciones hay en ${phase.label}?`, ...plain(`${phase.number} tiene ${lessonNoun(total)}${typeText}.${languageText}`) }];
  const guide = phase.guide.prerequisites ? `La guía de la fase indica estos requisitos previos: ${phase.guide.prerequisites}` : '';
  let prerequisites = plain(guide || 'No se requiere ninguna fase previa. Empieza por la primera lección.');
  if (phase.before.length) {
    const lead = guide ? `${guide} ` : '';
    const before = phaseLinks(phase.before);
    prerequisites = {
      answer: `${lead}En la hoja de ruta, esta fase se apoya en ${before.text}.`,
      html: `${escapeHtml(lead)}En la hoja de ruta, esta fase se apoya en ${before.html}.`,
    };
  }
  questions.push({ question: `¿Qué debo saber antes de empezar la ${phase.number.toLowerCase()}?`, ...prerequisites });
  questions.push({ question: `¿Es gratuita la ${phase.number.toLowerCase()}?`, ...plain(`Sí. Las ${lessonNoun(total)} se leen gratis en este sitio, sin cuenta. El código de las lecciones es de código abierto bajo la licencia MIT.`) });
  if (phase.minutes) {
    questions.push({ question: `¿Cuánto tarda ${phase.number}?`, ...plain(`Las estimaciones de tiempo de las ${lessonNoun(total)} suman ${hoursText(phase.minutes)}.`) });
  }
  if (phase.after.length) {
    const after = phaseLinks(phase.after);
    const verb = phase.after.length === 1 ? 'se apoya' : 'se apoyan';
    questions.push({ question: `¿Qué viene después de la ${phase.number.toLowerCase()}?`, answer: `${after.text} ${verb} en esta fase.`, html: `${after.html} ${verb} en esta fase.` });
  }
  return questions;
}

function phaseDescription(phase) {
  const lessons = count(phase.lessons.length, 'lección gratuita', 'lecciones gratuitas');
  const first = phase.lessons[0].title;
  const last = phase.lessons[phase.lessons.length - 1].title;
  const candidates = [`${phase.lede} ${lessons}, de ${first} a ${last}.`, `${phase.lede} ${lessons}, empezando por ${first}.`, `${phase.lede} ${lessons}.`];
  return candidates.find(candidate => candidate.length <= 160) || clipSentences(phase.lede, 160);
}

function phasePage(phase, context) {
  const canonical = ORIGIN + phase.href;
  const crumbs = [{ name: 'Inicio', href: '/' }, { name: 'Catálogo del curso', href: '/catalog' }, { name: phase.label, href: phase.href }];
  const facts = phaseFacts(phase);
  const questions = phaseQuestions(phase, facts);
  const description = phaseDescription(phase);
  const stats = [`<li><strong>${phase.lessons.length}</strong> lecciones</li>`]
    .concat(facts.types.length > 1 ? facts.types.map(([type, total]) => `<li><strong>${total}</strong> ${escapeHtml(type.toLowerCase())}</li>`) : [])
    .concat(phase.hours ? [`<li><strong>~${phase.hours}</strong> horas</li>`] : [])
    .concat(facts.languages.length ? [`<li>${escapeHtml(facts.languages.slice(0, 4).join(', '))}</li>`] : []);
  const { start, command, record, intro } = phase.guide;
  const startHtml = start
    ? `<section class="hub-section" aria-labelledby="start"><h2 id="start">Empieza ${phase.number}</h2><p><span class="hub-label">${escapeHtml(start.label)}</span> <a href="${start.lesson.href}">${escapeHtml(start.lesson.title)}</a></p>`
      + `${command ? `<p>Ejecuta este comando desde la raíz del repositorio:</p><pre class="hub-code"><code>${escapeHtml(command)}</code></pre>` : ''}`
      + `${record ? `<p>${escapeHtml(record)}</p>` : ''}</section>`
    : '';
  const termsHtml = phase.terms.length
    ? `<section class="hub-section" aria-labelledby="terms"><h2 id="terms">Términos del glosario en esta fase</h2><ul class="hub-terms">${phase.terms.map(termItemHtml).join('')}</ul></section>`
    : '';
  const neighbor = other => other && { href: other.href, text: other.label };

  const main = `<main id="main" class="hub-page"><div class="container hub-wrap">${breadcrumbHtml(crumbs)}`
    + `<header class="hub-hero"><p class="hub-kicker">${escapeHtml(phase.number)} · ${escapeHtml(phase.name)}</p><h1>${escapeHtml(phase.headline)}</h1>`
    + `<p class="hub-lede">${escapeHtml(phase.lede)}</p><ul class="hub-stats">${stats.join('')}</ul>`
    + (phase.sheets.length ? `<p class="hub-sheet">Hojas de referencia: ${phase.sheets.map(sheet => `<a href="${escapeHtml(sheet.href)}">${escapeHtml(sheet.title)}</a>`).join(', ')}</p>` : '')
    + `${intro.map(paragraph => `<p>${escapeHtml(paragraph)}</p>`).join('')}</header>`
    + startHtml
    + `<section class="hub-section" aria-labelledby="lessons"><h2 id="lessons">Las ${count(phase.lessons.length, 'lección', 'lecciones')} de ${escapeHtml(phase.number)}</h2><ol class="hub-lessons">${phase.lessons.map(lesson => lessonItemHtml(lesson, false)).join('')}</ol></section>`
    + termsHtml
    + `<section class="hub-section hub-faq" aria-labelledby="faq"><h2 id="faq">Preguntas frecuentes</h2>${questions.map(item => `<h3>${escapeHtml(item.question)}</h3><p>${item.html}</p>`).join('')}</section>`
    + pagerHtml('Fase anterior y siguiente', neighbor(phase.previous), neighbor(phase.next))
    + '</div></main>';

  return pageShell({
    title: phase.headline,
    description,
    href: phase.href,
    card: `phase/${phase.slug}`,
    ogType: 'website',
    jsonLd: [
      {
        '@type': 'Course',
        '@id': `${canonical}#course`,
        name: phase.label,
        description,
        url: canonical,
        inLanguage: 'es',
        isAccessibleForFree: true,
        ...(phase.hours ? { timeRequired: `PT${phase.hours}H` } : {}),
        ...(phase.before.length ? { coursePrerequisites: phase.before.map(other => ({ '@type': 'Course', name: other.label, url: ORIGIN + other.href })) } : {}),
        isPartOf: { '@type': 'Course', name: 'AI Engineering from Scratch', url: ORIGIN },
        hasPart: phase.lessons.map(lesson => ({ '@type': 'LearningResource', name: lesson.title, url: lesson.url })),
      },
      breadcrumbJsonLd(crumbs),
      faqJsonLd(questions),
    ],
    main,
  }, context);
}

function termMarkdown(model) {
  const { term } = model;
  const questions = termQuestions(term);
  const lines = [`# ${questions[0].question}`, '', `Página canónica: ${ORIGIN}${termPath(model.slug)}`, `Categoría: ${categoryEs(term.category)}`];
  if (term.aliases.length) lines.push(`También se llama: ${term.aliases.join(', ')}`);
  lines.push('', term.means);
  if (term.says) lines.push('', `Lo que se suele decir: "${term.says}"`);
  for (const item of questions.slice(1)) lines.push('', `## ${item.question}`, '', item.answer);
  if (term.example) lines.push('', `## ${term.term} en la práctica`, '', term.example);
  if (term.whyCalled) lines.push('', `## ¿Por qué se llama ${term.term}?`, '', term.whyCalled);
  const lessons = model.learn.concat(model.titled.concat(model.mentioned).slice(0, MAX_COVERED_LESSONS));
  if (lessons.length) {
    lines.push('', '## Lecciones', '');
    for (const lesson of lessons) lines.push(`- [${lesson.title}](${lesson.url}) (${lesson.phaseLabel})`);
  }
  if (model.related.length) {
    lines.push('', '## Términos relacionados', '');
    for (const related of model.related) lines.push(`- [${related.term.term}](${ORIGIN}${related.href})`);
  }
  if (term.sources.length) {
    lines.push('', '## Fuentes', '');
    for (const source of term.sources) lines.push(`- [${source.label}](${source.url})`);
  }
  lines.push('', `[Glosario](${ORIGIN}/glossary) | [Índice del plan de estudios](${ORIGIN}/llms.txt)`, '');
  return lines.join('\n');
}

function phaseMarkdown(phase) {
  const lines = [`# ${phase.headline}`, '', `Página canónica: ${ORIGIN}${phase.href}`, '', phase.lede];
  for (const paragraph of phase.guide.intro) lines.push('', paragraph);
  lines.push('', `## Lecciones de ${phase.label}`, '');
  for (const lesson of phase.lessons) {
    const meta = [lesson.type, lesson.languages.join(', '), lesson.minutes ? `~${lesson.minutes} min` : ''].filter(Boolean).join(', ');
    lines.push(`${lesson.number}. [${lesson.title}](${lesson.url})${lesson.summary ? `: ${lesson.summary}` : ''}${meta ? ` (${meta})` : ''}`);
  }
  if (phase.guide.command) lines.push('', '## Empieza', '', 'Ejecuta este comando desde la raíz del repositorio:', '', '```bash', phase.guide.command, '```');
  if (phase.terms.length) {
    lines.push('', '## Términos del glosario en esta fase', '');
    for (const model of phase.terms) lines.push(`- [${model.term.term}](${ORIGIN}${model.href})`);
  }
  lines.push('', '## Preguntas frecuentes');
  for (const item of phaseQuestions(phase, phaseFacts(phase))) lines.push('', `### ${item.question}`, '', item.answer);
  lines.push('', `[Catálogo del curso](${ORIGIN}/catalog) | [Índice del plan de estudios](${ORIGIN}/llms.txt)`, '');
  return lines.join('\n');
}

function glossaryJsonLd(termModels) {
  return {
    '@context': 'https://schema.org',
    '@type': 'DefinedTermSet',
    '@id': `${ORIGIN}/glossary#terms`,
    name: 'Glosario de ingeniería de IA',
    url: `${ORIGIN}/glossary`,
    inLanguage: 'es',
    hasDefinedTerm: termModels.map(model => ({ '@type': 'DefinedTerm', name: model.term.term, url: ORIGIN + model.href })),
  };
}

function glossaryIndexHtml(termModels, categories) {
  const groups = categories.map(category => {
    const members = termModels.filter(model => model.term.category === category)
      .sort((a, b) => a.term.term.localeCompare(b.term.term, 'en'));
    if (!members.length) return '';
    const links = members.map(model => (model.page
      ? `<li><a href="glossary/${model.slug}" data-term-page="${model.slug}">${escapeHtml(model.term.term)}</a></li>`
      : `<li><a href="#${model.slug}">${escapeHtml(model.term.term)}</a></li>`)).join('');
    return `            <section aria-label="${escapeHtml(category)}"><h3>${escapeHtml(category)}</h3><ul>${links}</ul></section>`;
  }).filter(Boolean);
  const pages = termModels.filter(model => model.page).length;
  return `          <section class="glossary-index" aria-labelledby="glossaryIndexTitle" data-generated-discovery="glossary">\n`
    + `            <h2 id="glossaryIndexTitle">Los ${termModels.length} términos por área de aprendizaje</h2>\n`
    + `            <p>${pages} términos tienen su propia página con la definición, por qué importa, la confusión habitual y los enlaces del curso.</p>\n`
    + `            <div class="glossary-index-groups">\n${groups.join('\n')}\n            </div>\n`
    + '          </section>';
}

function writeFiles(directory, files, extension) {
  fs.mkdirSync(directory, { recursive: true });
  const keep = new Set(files.map(file => file.name + extension));
  for (const name of fs.readdirSync(directory)) {
    if (name.endsWith(extension) && !keep.has(name)) fs.unlinkSync(path.join(directory, name));
  }
  for (const file of files) fs.writeFileSync(path.join(directory, file.name + extension), file.body, 'utf8');
}

function buildEnglishLessonMetaFor(phases) {
  // Lazy require: build.js loads this module at top level, so a top-level require back would cycle.
  return require('./build.js').buildEnglishLessonMeta(phases);
}

function buildHubs({ phases, prerequisites, glossary, categories, lessonManifest, minutes = {}, englishLessonMeta, root = REPO_ROOT, siteDir = __dirname, cheatsheets = {} }) {
  const phaseModels = buildPhaseModels(phases, prerequisites, lessonManifest, minutes, root, englishLessonMeta || buildEnglishLessonMetaFor(phases));
  for (const phase of phaseModels) phase.sheets = cheatsheets[phase.slug] || [];
  const termModels = buildTermModels(glossary, phaseModels);
  const context = {
    phaseModels,
    termModels,
    alphabetical: termModels.slice().sort((a, b) => a.term.term.localeCompare(b.term.term, 'en')),
    footer: siteFooter(phaseModels, termModels, categories),
    headAssets: versionHtml(HEAD_ASSETS, siteDir),
    bodyAssets: versionHtml(BODY_ASSETS, siteDir),
  };
  const pages = termModels.filter(model => model.page);
  return {
    phaseModels,
    termModels,
    termPages: pages.map(model => ({ name: model.slug, href: model.href, html: termPage(model, context), markdown: termMarkdown(model) })),
    phasePages: phaseModels.map(phase => ({ name: phase.slug, href: phase.href, html: phasePage(phase, context), markdown: phaseMarkdown(phase) })),
    lessonTerms: lessonTermMap(termModels),
    glossaryJsonLd: `  <script type="application/ld+json">${jsonForHtml(glossaryJsonLd(termModels))}</script>`,
    glossaryIndex: glossaryIndexHtml(termModels, categories),
    skipped: termModels.filter(model => !model.page).map(model => ({ term: model.term.term, reason: model.skipReason })),
  };
}

function writeHubs(options, siteDir = __dirname) {
  const hubs = buildHubs({ ...options, siteDir });
  for (const [kind, list] of [['glossary', hubs.termPages], ['phase', hubs.phasePages]]) {
    writeFiles(path.join(siteDir, 'hubs', kind), list.map(page => ({ name: page.name, body: page.html })), '.html');
    writeFiles(path.join(siteDir, 'agent-pages', kind), list.map(page => ({ name: page.name, body: page.markdown })), '.md');
  }
  fs.writeFileSync(path.join(siteDir, 'lesson-terms.json'), JSON.stringify({ lessons: hubs.lessonTerms }) + '\n', 'utf8');
  console.log(`   wrote ${hubs.termPages.length} glossary term pages (${hubs.skipped.length} short entries stay on /glossary) and ${hubs.phasePages.length} phase hubs`);
  return hubs;
}

module.exports = { buildHubs, writeHubs, SITE_HEADER };
