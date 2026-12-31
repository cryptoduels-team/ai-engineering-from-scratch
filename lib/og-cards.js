'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { normalizeWhitespace } = require('./lesson-document');
const { lessonCleanPath } = require('./hub-routes');

const ORIGIN = 'https://aiengineeringfromscratch.com';
const BRAND = 'Open source · MIT';
const INDEPENDENT = 'Preparación independiente';
const STATIC_TYPES = ['page', 'project', 'manual', 'term', 'phase'];
const CARD_URL = new RegExp(`(${ORIGIN.replace(/\./g, '\\.')}/og/(${STATIC_TYPES.join('|')})/([a-z0-9-]+)\\.png)(?:\\?v=[0-9a-f]+)?`, 'g');
const CARD_TAG = new RegExp(`([ \\t]*)<meta property="og:image" content="${CARD_URL.source}">`, 'g');
const COMPANION_TAG = /[ \t]*<meta (?:property="og:image:(?:width|height|alt)"|name="twitter:(?:card|image|image:alt)") content="[^"]*">\r?\n?/g;
const LEVEL_NAMES = { 1: 'Inicial', 2: 'Constructor', 3: 'Ingeniería', 4: 'Sistemas', 5: 'Frontera' };
const PAGES = {
  about: ['Acerca de', 'Sobre este plan de estudios', 'Por qué existe este plan de estudios, quién lo construye y cómo se hace el sitio.', '/about'],
  catalog: ['Catálogo · {lessons} lecciones', 'Catálogo de lecciones', 'Busca y filtra cada lección de las {phases} fases.', '/catalog'],
  glossary: ['Glosario · {terms} términos', 'Glosario de ingeniería de IA', 'Definiciones precisas con ejemplos, distinciones y enlaces al curso.', '/glossary'],
  roadmap: ['Ruta · {phases} fases', 'Ruta del curso', 'Sigue cada prerrequisito y encuentra tu próxima fase.', '/roadmap'],
  'learning-paths': ['Rutas de aprendizaje', 'Rutas de aprendizaje de ingeniería de IA', 'Rutas principales y rutas profesionales, cada una ligada a lecciones prácticas.', '/learning-paths'],
  blogs: ['Blogs y guías', 'Blogs y guías de ingeniería de IA', 'Análisis profundos y guías prácticas sobre agentes, inferencia y RAG.', '/blogs'],
  sponsors: ['Patrocinadores', 'Patrocina el plan de estudios', 'Patrocinadores actuales, niveles y reglas que mantienen el curso independiente.', '/sponsors'],
  landscape: ['Panorama · datos abiertos', 'Panorama de ingeniería de IA', 'Herramientas de ingeniería de IA de código abierto y cerrado, agrupadas por trabajo.', '/landscape'],
  developer: ['Desarrolladores', 'Documentación de API y MCP', 'Búsqueda, Markdown, OpenAPI y un servidor MCP alojado para el plan de estudios.', '/developer'],
  contact: ['Contacto', 'Contacto', 'Escribe al mantenedor y a los contribuidores por los canales públicos del proyecto.', '/contact'],
  'how-to-learn': ['Empieza aquí', 'Cómo trabajar una lección', 'Qué hacer en Constrúyelo, Úsalo y Entrégalo, y en los ejercicios.', '/how-to-learn'],
  'whats-new': ['Lanzamientos', 'Novedades', 'Cada edición del curso, de la más nueva a la más vieja.', '/whats-new'],
  privacy: ['Privacidad', 'Privacidad', 'Cómo el sitio del plan de estudios maneja datos y analítica.', '/privacy'],
  certifications: ['Certificaciones · {tracks} rutas', 'Preparación de certificación', 'Estudia los sistemas, practica las decisiones y mide tu preparación.', '/certifications'],
  assessment: ['Evaluación de práctica', 'Evaluación de práctica', 'Práctica cronometrada original con retroalimentación por dominio de examen.', '/assessment'],
  projects: ['Proyectos · {projects} listos', 'Proyectos', 'Construye proyectos reales de IA de simple a avanzado, evaluado etapa por etapa.', '/projects'],
  project: ['Proyecto', 'Construye un proyecto real de IA', 'Un proyecto real de IA construido etapa por etapa, con pruebas en cada etapa.', '/projects'],
  practice: ['Práctica · corre en tu navegador', 'Práctica', 'Implementa, investiga, entrena y experimenta en tu navegador.', '/practice'],
  interviews: ['Entrevistas · preguntas e incidentes', 'Entrevistas', 'Preguntas de entrevista e incidentes medidos, cada uno ligado a su lección.', '/interviews'],
  playground: ['Corre en tu navegador', 'Playground', 'Edita y ejecuta código de lecciones en tu navegador sin instalar nada.', '/playground'],
  highlights: ['Guardado en este navegador', 'Mis resaltados', 'Cada resaltado y nota que guardaste, con búsqueda, filtros y exportación.', '/highlights'],
  skills: ['Skills · para tu agente de código', 'Skills', 'Lecciones del curso, pruebas de nivel y herramientas de figuras para tu agente de código.', '/skills'],
  manuals: ['Manuales · {manuals} publicados', 'Manuales', 'Manuales extensos que explican un tema en una versión exacta.', '/manuals'],
  'inside-an-ai-agent': ['Simulación interactiva', 'Dentro de un agente de IA', 'Un agente de IA es más que una llamada a un LLM. Rompe la máquina para ver por qué.', '/inside-an-ai-agent.html'],
  'inside-a-decompiler': ['Simulación interactiva', 'Dentro de un descompilador', 'Rompe la máquina para ver qué partes del código descompilado son conjeturas.', '/inside-a-decompiler.html'],
  'inside-an-llm-serving-gpu': ['Simulación interactiva', 'Dentro de un GPU sirviendo LLM', 'La decodificación lee cada peso por cada token. Mira por qué la memoria fija la velocidad.', '/inside-an-llm-serving-gpu.html'],
};
const POSTERS = { 'inside-an-ai-agent': 'anatomy/inside-an-ai-agent-og.png', 'inside-a-decompiler': 'anatomy/inside-a-decompiler-og.png', 'inside-an-llm-serving-gpu': 'anatomy/inside-an-llm-serving-gpu-og.png' };

let renderer;

function readPoster(image) {
  if (image === POSTERS['inside-an-ai-agent']) {
    return fs.readFileSync(path.join(__dirname, '..', 'site', 'anatomy', 'inside-an-ai-agent-og.png'));
  }
  if (image === POSTERS['inside-a-decompiler']) {
    return fs.readFileSync(path.join(__dirname, '..', 'site', 'anatomy', 'inside-a-decompiler-og.png'));
  }
  if (image === POSTERS['inside-an-llm-serving-gpu']) {
    return fs.readFileSync(path.join(__dirname, '..', 'site', 'anatomy', 'inside-an-llm-serving-gpu-og.png'));
  }
  throw new Error(`Unknown social card poster: ${image}`);
}

function card(label, meta, title, description, page) {
  return { label: normalizeWhitespace(label), meta: normalizeWhitespace(meta), title: normalizeWhitespace(title), description: normalizeWhitespace(description), path: page };
}

function summary(title, description) {
  const value = normalizeWhitespace(description);
  const prefix = `${normalizeWhitespace(title)}: `;
  return value.toLowerCase().startsWith(prefix.toLowerCase()) ? value.slice(prefix.length) : value;
}

function pageCard(id, stats) {
  if (id === 'home') {
    return {
      kind: 'home',
      label: 'FIG_000 · El plan de estudios',
      meta: BRAND,
      title: 'AI Engineering from Scratch',
      description: 'Construye cada sistema de IA a mano, desde la matemática hacia arriba. Tu agente de código es el tutor.',
      stats: [`${stats.lessons} lecciones`, `${stats.phases} fases`, `${stats.skills} skills`, `${stats.prompts} prompts`],
    };
  }
  const fill = template => template.replace(/\{(\w+)\}/g, (_, key) => String(stats[key]));
  const [label, title, description, page] = PAGES[id];
  const spec = card(fill(label), BRAND, title, fill(description), page);
  if (POSTERS[id]) {
    spec.image = POSTERS[id];
    spec.imageHash = crypto.createHash('sha256').update(readPoster(spec.image)).digest('hex').slice(0, 12);
  }
  return spec;
}

function lessonCard(entry, lang = 'en') {
  const context = entry.context || {};
  const match = /^phases\/(\d+)-[^/]+\/(\d+)-/.exec(entry.path) || /\/lessons\/(\d+)-/.exec(entry.path) || [];
  const translated = lang !== 'en';
  const certification = context.kind === 'certification';
  const label = certification
    ? `${String(context.programName || 'Certificación').replace(/\s+curriculum$/i, '')} · Lección ${match[1] || ''}`
    : `Lección ${match.slice(1).join('.')} · ${context.phaseName || 'AI Engineering from Scratch'}`;
  const languages = String(context.languages || '').split(',').map(normalizeWhitespace).filter(value => value && value !== '—').join(', ');
  const meta = translated ? `Traducción · ${lang}` : certification ? INDEPENDENT : [context.type, languages].filter(Boolean).join(' · ');
  const cleanPath = lessonCleanPath(entry.path);
  const language = translated ? `lang=${lang}` : '';
  const page = cleanPath ? `${cleanPath}${language ? `?${language}` : ''}` : `/lesson?path=${entry.path}${language ? `&${language}` : ''}`;
  return card(label, meta, entry.title, summary(entry.title, entry.description), page);
}

function trackCard(entry) {
  const lessons = Array.isArray(entry.lessons) ? entry.lessons.length : 0;
  return card(`Ruta de certificación · ${lessons} lecciones`, INDEPENDENT, entry.title, summary(entry.title, entry.description), `/certification?id=${entry.id}`);
}

function projectCard(project) {
  const stages = Array.isArray(project.stages) ? project.stages.length : 0;
  return card(`Proyecto · Nivel ${project.level} ${LEVEL_NAMES[project.level] || ''}`, `${stages} etapas · ${project.hours} horas`, project.title, project.tagline, `/project?id=${project.id}`);
}

function manualCard(manual) {
  const pin = manual.pin || {};
  return card(`Manual · Edición ${manual.edition}`, pin.version ? `Anclado · ${pin.version}` : '', manual.title, manual.subtitle || manual.summary, `/manual-${manual.id}`);
}

function termCard(term) {
  return card(`Término del glosario · ${term.category || 'ingeniería de IA'}`, BRAND, term.term, term.means, `/glossary/${term.slug}`);
}

function phaseCard(phase) {
  return card(`Fase ${String(phase.id).padStart(2, '0')} · ${phase.lessons} lecciones`, BRAND, phase.name, phase.description, `/phase/${phase.slug}`);
}

function socialCards({ stats, projects, manuals, terms = [], phases = [] }) {
  const counts = { ...stats, projects: projects.length, manuals: manuals.length };
  const cards = {};
  for (const id of ['home'].concat(Object.keys(PAGES))) cards[`page/${id}`] = pageCard(id, counts);
  for (const project of projects) cards[`project/${project.id}`] = projectCard(project);
  for (const manual of manuals) cards[`manual/${manual.id}`] = manualCard(manual);
  for (const term of terms) cards[`term/${term.slug}`] = termCard(term);
  for (const phase of phases) cards[`phase/${phase.slug}`] = phaseCard(phase);
  return cards;
}

function rendererVersion() {
  if (!renderer) {
    const fonts = path.join(__dirname, 'og-fonts');
    const files = fs.readdirSync(fonts).filter(name => name.endsWith('.json')).sort().map(name => path.join(fonts, name));
    const hash = crypto.createHash('sha256');
    for (const file of [path.join(__dirname, 'og-render.js')].concat(files)) hash.update(fs.readFileSync(file));
    renderer = hash.digest('hex');
  }
  return renderer;
}

function cardVersion(spec) {
  return crypto.createHash('sha256').update(rendererVersion()).update(JSON.stringify(spec)).digest('hex').slice(0, 12);
}

function cardPath(type, id, spec, lang = 'en') {
  return `/og/${type}/${id}.png?${lang === 'en' ? '' : `lang=${lang}&`}v=${cardVersion(spec)}`;
}

function cardUrl(type, id, spec, lang) {
  return ORIGIN + cardPath(type, id, spec, lang);
}

function escapeAttribute(value) {
  return String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function cardTags(url, spec) {
  const image = escapeAttribute(url);
  const alt = escapeAttribute(spec.kind === 'home' ? spec.title : `${spec.title} - AI Engineering from Scratch`);
  return [
    `<meta property="og:image" content="${image}">`,
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    `<meta property="og:image:alt" content="${alt}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:image" content="${image}">`,
    `<meta name="twitter:image:alt" content="${alt}">`,
  ];
}

function stampCards(html, cards) {
  const spec = (type, id) => {
    const found = cards && Object.prototype.hasOwnProperty.call(cards, `${type}/${id}`) ? cards[`${type}/${id}`] : null;
    if (!found) throw new Error(`No social card for ${type}/${id}; run site/build.js first`);
    return found;
  };
  const tagged = html.match(CARD_TAG)
    ? html.replace(COMPANION_TAG, '').replace(CARD_TAG, (match, indent, url, type, id) => cardTags(url, spec(type, id)).map(tag => indent + tag).join('\n'))
    : html;
  return tagged.replace(CARD_URL, (match, url, type, id) => `${url}?v=${cardVersion(spec(type, id))}`);
}

module.exports = {
  ORIGIN,
  PAGES,
  STATIC_TYPES,
  cardPath,
  cardTags,
  cardUrl,
  cardVersion,
  lessonCard,
  pageCard,
  readPoster,
  socialCards,
  stampCards,
  trackCard,
};
