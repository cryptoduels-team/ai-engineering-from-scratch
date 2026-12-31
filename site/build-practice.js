'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const markdown = require('./lesson-markdown');
const code = require('./lib/code');
const { phaseSlug, lessonCleanPath } = require('../lib/hub-routes');
const { SITE_HEADER } = require('./build-hubs');
const { versionHtml } = require('./version-assets');

const ORIGIN = 'https://aiengineeringfromscratch.com';
const REPO = 'https://github.com/rohitg00/ai-engineering-from-scratch';
const REPO_ROOT = path.resolve(__dirname, '..');
const SOURCE_DIR = 'practice';
const OUTPUT_DIR = 'practice';
const BASE = '/practice';
const TRACKS = `${BASE}/tracks`;
const CARD = 'page/practice';
const DIFFICULTIES = ['easy', 'medium', 'hard'];
const DIFFICULTY_LABELS = { easy: 'Fácil', medium: 'Media', hard: 'Difícil' };
const TAG_LABELS = {
  'actor-critic': 'actor-crítico',
  'adam': 'Adam',
  'advantages': 'ventajas',
  'agents': 'agentes',
  'alignment': 'alineación',
  'attention': 'atención',
  'backpropagation': 'retropropagación',
  'batch-norm': 'normalización por lotes',
  'beam-search': 'búsqueda en haz',
  'benchmarking': 'evaluación comparativa',
  'bias-variance': 'sesgo y varianza',
  'bigram': 'bigrama',
  'bm25': 'BM25',
  'bpe': 'BPE',
  'chain-rule': 'regla de la cadena',
  'class-imbalance': 'desequilibrio de clases',
  'classification': 'clasificación',
  'clip': 'CLIP',
  'clustering': 'agrupamiento',
  'contrastive-learning': 'aprendizaje contrastivo',
  'cosine-similarity': 'similitud del coseno',
  'cross-entropy': 'entropía cruzada',
  'ddpm': 'DDPM',
  'decision-trees': 'árboles de decisión',
  'decoding': 'decodificación',
  'diffusion': 'difusión',
  'distances': 'distancias',
  'dpo': 'DPO',
  'eigenvalues': 'valores propios',
  'entropy': 'entropía',
  'exploration': 'exploración',
  'fine-tuning': 'ajuste fino',
  'flash-attention': 'FlashAttention',
  'flow-matching': 'emparejamiento de flujos',
  'focal-loss': 'pérdida focal',
  'generative-models': 'modelos generativos',
  'gini-impurity': 'impureza de Gini',
  'goodput': 'rendimiento útil',
  'gqa': 'GQA',
  'gradient-descent': 'descenso por gradiente',
  'gradients': 'gradientes',
  'grpo': 'GRPO',
  'hybrid-retrieval': 'recuperación híbrida',
  'inference': 'inferencia',
  'information-retrieval': 'recuperación de información',
  'int8': 'INT8',
  'json-schema': 'JSON Schema',
  'kl-divergence': 'divergencia KL',
  'kv-cache': 'caché KV',
  'language-model': 'modelo de lenguaje',
  'layer-norm': 'normalización por capas',
  'learning-rate': 'tasa de aprendizaje',
  'linear-algebra': 'álgebra lineal',
  'linear-regression': 'regresión lineal',
  'llm-inference': 'inferencia con LLM',
  'load-balancing': 'distribución de carga',
  'log-loss': 'pérdida logarítmica',
  'logistic-regression': 'regresión logística',
  'lora': 'LoRA',
  'loss-functions': 'funciones de pérdida',
  'masking': 'enmascaramiento',
  'mini-batch': 'minilote',
  'mixture-of-experts': 'mezcla de expertos',
  'mlp': 'MLP',
  'model-selection': 'selección de modelos',
  'mse': 'error cuadrático medio',
  'multi-head-attention': 'atención multicabeza',
  'noise-schedule': 'programa de ruido',
  'normalization': 'normalización',
  'numerical-stability': 'estabilidad numérica',
  'ode-solvers': 'resolución de EDO',
  'optimization': 'optimización',
  'optimizers': 'optimizadores',
  'outliers': 'valores atípicos',
  'overfitting': 'sobreajuste',
  'parsing': 'análisis sintáctico',
  'policy-gradient': 'gradiente de política',
  'policy-gradients': 'gradientes de política',
  'positional-encoding': 'codificación posicional',
  'power-iteration': 'método de la potencia',
  'ppo': 'PPO',
  'probability': 'probabilidad',
  'q-learning': 'Q-learning',
  'quantization': 'cuantización',
  'rank-fusion': 'fusión de posiciones',
  'ranking': 'clasificación por relevancia',
  'rectified-flow': 'flujo rectificado',
  'regression': 'regresión',
  'regularization': 'regularización',
  'reinforcement-learning': 'aprendizaje por refuerzo',
  'reshape': 'cambio de forma',
  'retrieval': 'recuperación',
  'returns': 'retornos',
  'rms-norm': 'RMSNorm',
  'rope': 'RoPE',
  'routing': 'enrutamiento',
  'sampling': 'muestreo',
  'sarsa': 'SARSA',
  'search': 'búsqueda',
  'serving': 'servicio de inferencia',
  'sparse-retrieval': 'recuperación dispersa',
  'speculative-decoding': 'decodificación especulativa',
  'subword': 'subpalabra',
  'svd': 'SVD',
  'temperature': 'temperatura',
  'tokenization': 'tokenización',
  'tool-calling': 'llamadas a herramientas',
  'unsupervised-learning': 'aprendizaje no supervisado',
  'vector-search': 'búsqueda vectorial',
  'vectorization': 'vectorización',
  'weight-decay': 'decaimiento de pesos',
  'xor': 'XOR',
};

function tagLabel(tag) {
  return Object.hasOwn(TAG_LABELS, tag) ? TAG_LABELS[tag] : tag;
}
const LAYERS = ['examples', 'properties', 'edge', 'reference'];
const KINDS = ['implement', 'research', 'train', 'lab'];
const KIND_LABELS = { implement: 'Implementar', research: 'Investigar', train: 'Entrenar', lab: 'Laboratorio' };
const KIND_TYPES = { implement: 'Ejercicio de código', research: 'Implementación de un método de investigación', train: 'Ejercicio de entrenamiento de modelo', lab: 'Laboratorio de experimentos' };
const KIND_SUMMARIES = {
  implement: 'Escribe una función que una lección construye. Las comprobaciones la comparan con ejemplos, propiedades, casos límite ocultos y una referencia.',
  research: 'Implementa el método de un artículo científico y comprueba si cumple las ecuaciones y propiedades descritas.',
  train: 'Entrena un modelo pequeño en tu navegador hasta una puntuación objetivo dentro de un presupuesto de pasos. Las comprobaciones lo miden con datos reservados.',
  lab: 'Ejecuta un experimento corto, mide el efecto de una variable y responde con números que las comprobaciones comparan con una ejecución de referencia.',
};
const ARXIV = /^https:\/\/arxiv\.org\/abs\/\d{4}\.\d{4,5}$/;
const PYODIDE_VERSION = '314.0.7';
const PYODIDE_BASE = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;
const FILES = ['meta.json', 'problem.md', 'starter.py', 'solution.py', 'tests.py', 'hints.md', 'notes.md', 'fixtures.json'];
const META_KEYS = ['id', 'title', 'kind', 'summary', 'difficulty', 'tags', 'lesson', 'cheatsheet', 'minutes', 'entry', 'collections', 'time_limit_s', 'mutants'];
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const FONT_LINK = 'https://fonts.googleapis.com/css2?family=VT323&family=Source+Serif+4:ital,opsz,wght@0,8..60,400..700;1,8..60,400..700&family=JetBrains+Mono:wght@400;500;700&display=swap';
const THEME_SCRIPT = "(function(){var r=document.documentElement,s='';try{s=localStorage.getItem('theme')||'';}catch(_){}r.setAttribute('data-theme',s||(window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'));function i(){var e=document.getElementById('themeIcon');if(e)e.textContent=r.getAttribute('data-theme')==='light'?'N':'D';}document.addEventListener('DOMContentLoaded',function(){i();var b=document.getElementById('themeToggle');if(b)b.addEventListener('click',function(){var n=r.getAttribute('data-theme')==='light'?'dark':'light';r.setAttribute('data-theme',n);try{localStorage.setItem('theme',n);}catch(_){}i();});});})();";
const HEAD_ASSETS = '<link rel="stylesheet" href="/style.css">\n<link rel="stylesheet" href="/practice.css">\n<link rel="stylesheet" href="/code.css">';
const BODY_ASSETS = '<script src="/header.js" defer></script>\n<script src="/code-copy.js" defer></script>\n<script src="/lesson-markdown.js" defer></script>\n<script src="/practice-store.js" defer></script>\n<script src="/practice.js" defer></script>';
const FOOTER_LINKS = [['/practice', 'Práctica'], ['/catalog', 'Catálogo'], ['/roadmap', 'Hoja de ruta'], ['/cheatsheets', 'Hojas de referencia'], ['/glossary', 'Glosario'], ['/about', 'Acerca de']];

function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function jsonForHtml(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

function sha(text) {
  return crypto.createHash('sha256').update(text).digest('hex').slice(0, 16);
}

function read(file) {
  return fs.readFileSync(file, 'utf8');
}

function renderMarkdown(md) {
  return markdown.parseMd(md, { renderCode: code.render });
}

function hintList(md) {
  const parts = md.replace(/\r\n/g, '\n').split(/^## .+$/m);
  return parts.slice(1).map(part => part.trim()).filter(Boolean);
}

function lessonTitle(root, lesson) {
  const spanish = path.join(root, 'site', 'i18n', 'es', lesson, 'docs', 'es.md');
  const file = fs.existsSync(spanish) ? spanish : path.join(root, lesson, 'docs', 'en.md');
  if (!fs.existsSync(file)) return '';
  const match = /^#\s+(.+?)\s*$/m.exec(read(file));
  return match ? match[1] : '';
}

function phaseOf(root, lesson) {
  const dir = lesson.split('/')[1] || '';
  const number = Number((/^(\d+)-/.exec(dir) || [])[1]);
  const readme = path.join(root, 'phases', dir, 'README.md');
  const title = fs.existsSync(readme) ? /^#\s+(?:Fase|Phase)\s+\d+\s*:\s*(.+?)\s*$/m.exec(read(readme)) : null;
  return { number, slug: phaseSlug(dir), name: title ? title[1] : dir.replace(/^\d+-/, '').replace(/-/g, ' ') };
}

function metaErrors(meta, id) {
  const errors = [];
  for (const key of META_KEYS) if (!(key in meta)) errors.push(`${id}: meta.json has no ${key}`);
  if (errors.length) return errors;
  if (meta.id !== id) errors.push(`${id}: meta.json id is ${meta.id}`);
  if (!ID.test(meta.id)) errors.push(`${id}: the id must be lower case words joined by hyphens`);
  if (!DIFFICULTIES.includes(meta.difficulty)) errors.push(`${id}: unknown difficulty ${meta.difficulty}`);
  if (!KINDS.includes(meta.kind)) errors.push(`${id}: unknown kind ${meta.kind}`);
  if (meta.kind === 'research' && !(meta.paper && ARXIV.test(meta.paper.url || '') && meta.paper.title)) errors.push(`${id}: a research problem needs a paper with an arXiv abstract url`);
  if (!Array.isArray(meta.tags) || !meta.tags.every(tag => ID.test(tag))) errors.push(`${id}: tags must be lower case hyphenated words`);
  if (!Array.isArray(meta.collections)) errors.push(`${id}: collections must be a list`);
  if (!/^phases\/\d\d-[a-z0-9-]+\/\d\d-[a-z0-9-]+$/.test(meta.lesson)) errors.push(`${id}: lesson must be phases/NN-phase/MM-lesson`);
  if (!Number.isInteger(meta.minutes) || !Number.isFinite(meta.time_limit_s)) errors.push(`${id}: minutes and time_limit_s must be numbers`);
  if (meta.kind === 'train' && !(meta.budget && Number.isInteger(meta.budget.steps) && meta.target && Number.isFinite(meta.target.value))) errors.push(`${id}: a train task needs budget.steps and target.value numbers`);
  if (meta.kind === 'research' && meta.paper && !Number.isInteger(meta.paper.year)) errors.push(`${id}: paper.year must be a number`);
  return errors;
}

function problemDirs(root) {
  const dir = path.join(root, SOURCE_DIR);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && !entry.name.startsWith('_') && fs.existsSync(path.join(dir, entry.name, 'meta.json')))
    .map(entry => entry.name)
    .sort();
}

function loadCollections(root) {
  const file = path.join(root, SOURCE_DIR, 'collections.json');
  return fs.existsSync(file) ? JSON.parse(read(file)) : [];
}

function loadProblem(root, id) {
  const dir = path.join(root, SOURCE_DIR, id);
  const missing = FILES.filter(name => !fs.existsSync(path.join(dir, name)));
  if (missing.length) return { id, errors: missing.map(name => `${id}: missing ${name}`) };
  const meta = JSON.parse(read(path.join(dir, 'meta.json')));
  const errors = metaErrors(meta, id);
  if (errors.length) return { id, errors };
  if (!fs.existsSync(path.join(root, meta.lesson, 'docs', 'en.md'))) errors.push(`${id}: lesson ${meta.lesson} does not exist`);
  if (meta.cheatsheet && !fs.existsSync(path.join(root, 'cheatsheets', `${meta.cheatsheet}.md`))) errors.push(`${id}: cheat sheet ${meta.cheatsheet} does not exist`);
  const files = {};
  for (const name of FILES) files[name] = read(path.join(dir, name));
  files['support.py'] = fs.existsSync(path.join(dir, 'support.py')) ? read(path.join(dir, 'support.py')) : '';
  const hints = hintList(files['hints.md']);
  return {
    id,
    meta,
    errors,
    files,
    href: `${BASE}/${id}`,
    phase: phaseOf(root, meta.lesson),
    lessonTitle: lessonTitle(root, meta.lesson) || meta.lesson,
    statementHtml: renderMarkdown(files['problem.md']),
    hintsHtml: hints.map(renderMarkdown),
    notesHtml: renderMarkdown(files['notes.md']),
    version: sha(FILES.filter(name => name !== 'solution.py').concat('support.py').map(name => files[name]).join('\u0000')),
    checks: countChecks(files['tests.py']),
  };
}

function countChecks(tests) {
  const counts = { examples: 0, properties: 0, edge: 0, reference: 0 };
  for (const match of tests.matchAll(/^@check\(\s*"(examples|properties|edge|reference)"/gm)) counts[match[1]] += 1;
  return counts;
}

function loadPractice(root = REPO_ROOT) {
  const collections = loadCollections(root);
  const problems = problemDirs(root).map(id => loadProblem(root, id));
  const errors = problems.flatMap(problem => problem.errors);
  const known = new Set(collections.map(item => item.id));
  for (const item of collections) if (!ID.test(item.id || '')) errors.push(`collection id ${JSON.stringify(item.id)} must be lower case words joined by hyphens`);
  for (const problem of problems) {
    if (!problem.meta) continue;
    for (const name of problem.meta.collections) if (!known.has(name)) errors.push(`${problem.id}: unknown collection ${name}`);
  }
  const order = { easy: 0, medium: 1, hard: 2 };
  const ready = problems.filter(problem => problem.meta).sort((a, b) => a.phase.number - b.phase.number || a.meta.lesson.localeCompare(b.meta.lesson) || order[a.meta.difficulty] - order[b.meta.difficulty] || a.id.localeCompare(b.id));
  const tracks = collections.map(item => ({
    ...item,
    href: `${TRACKS}/${item.id}`,
    problems: ready.filter(problem => problem.meta.collections.includes(item.id))
      .sort((a, b) => order[a.meta.difficulty] - order[b.meta.difficulty] || a.phase.number - b.phase.number || a.meta.minutes - b.meta.minutes || a.id.localeCompare(b.id)),
  })).filter(item => item.problems.length);
  return { problems: ready, tracks, errors };
}

function difficultyBadge(difficulty) {
  return `<span class="pr-diff pr-diff-${difficulty}">${DIFFICULTY_LABELS[difficulty]}</span>`;
}

function kindBadge(kind) {
  return `<span class="pr-kind pr-kind-${kind}">${KIND_LABELS[kind]}</span>`;
}

function citationHtml(paper) {
  return `<p class="pr-cite"><span>Artículo de referencia</span> <a href="${escapeHtml(paper.url)}" rel="nofollow noopener external" target="_blank">${escapeHtml(paper.title)}</a>, ${escapeHtml(paper.authors)}, ${paper.year}.</p>`;
}

function lessonHref(lesson) {
  return lessonCleanPath(lesson) || `/lesson?path=${encodeURIComponent(lesson)}`;
}

function footer() {
  const links = FOOTER_LINKS.map(([href, label]) => `<a href="${href}">${escapeHtml(label)}</a>`).join('');
  return `<footer class="pr-site-foot"><nav class="footer-links" aria-label="Sitio">${links}</nav><p>Cada tarea se ejecuta en tu navegador. Tu código y tu progreso se quedan en este dispositivo.</p></footer>`;
}

function shell({ title, description, href, main, bodyClass, jsonLd, robots }, assets) {
  const canonical = ORIGIN + href;
  const image = `${ORIGIN}/og/${CARD}.png`;
  const ld = jsonLd ? `\n<script type="application/ld+json">${jsonForHtml(jsonLd)}</script>` : '';
  const robotsTag = robots ? `\n<meta name="robots" content="${robots}">` : '';
  return `<!DOCTYPE html>
<html lang="es" data-theme="light">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<base href="/">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">${robotsTag}
<link rel="canonical" href="${canonical}">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:image" content="${image}">
<meta property="og:url" content="${canonical}">
<meta property="og:type" content="article">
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
${assets.head}
<script>${THEME_SCRIPT}</script>${ld}
</head>
<body class="${bodyClass}">
<a href="${href}#main" class="skip-link">Saltar al contenido</a>
${SITE_HEADER}
${main}
${footer()}
${assets.body}
</body>
</html>
`;
}

function rowHtml(problem) {
  const { meta, phase } = problem;
  const search = [meta.title, meta.summary, meta.tags.join(' '), meta.tags.map(tagLabel).join(' '), problem.lessonTitle, phase.name].join(' ').toLowerCase();
  const tags = meta.tags.map(tag => `<span class="pr-tag">${escapeHtml(tagLabel(tag))}</span>`).join(' ');
  return `<li class="pr-row" data-id="${meta.id}" data-kind="${meta.kind}" data-difficulty="${meta.difficulty}" data-phase="${phase.number}" data-tags="${escapeHtml(meta.tags.join(' '))}" data-tracks="${escapeHtml(meta.collections.join(' '))}" data-search="${escapeHtml(search)}"><span class="pr-status" data-status-for="${meta.id}" aria-label="Sin empezar"></span><div class="pr-row-main"><a class="pr-row-title" href="${problem.href}">${escapeHtml(meta.title)}</a><p class="pr-row-sum">${escapeHtml(meta.summary)}</p><p class="pr-row-tags">${tags}</p></div><div class="pr-row-side">${kindBadge(meta.kind)} ${difficultyBadge(meta.difficulty)} <span class="pr-row-phase">Fase ${String(phase.number).padStart(2, '0')}</span> <span class="pr-row-min">${meta.minutes} min</span></div></li>`;
}

function optionList(values, all) {
  return `<option value="">${escapeHtml(all)}</option>${values.map(([value, label]) => `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`).join('')}`;
}

function indexMain(built) {
  const { problems, tracks } = built;
  const phases = Array.from(new Map(problems.map(problem => [problem.phase.number, problem.phase])).values()).sort((a, b) => a.number - b.number);
  const tags = Array.from(new Set(problems.flatMap(problem => problem.meta.tags))).sort();
  const counts = DIFFICULTIES.map(level => [level, problems.filter(problem => problem.meta.difficulty === level).length]);
  const ids = problems.map(problem => problem.id);
  const head = `<header class="pr-index-head"><p class="pr-kicker">AI Engineering from Scratch</p><h1>Práctica</h1><p class="pr-lede">Pon en práctica lo aprendido en las lecciones. Implementa métodos de artículos científicos, entrena modelos pequeños y mide los resultados de tus experimentos. Cada ejercicio se ejecuta en tu navegador con Python y NumPy. Las comprobaciones explican qué falló y por qué. Si necesitas repasar, sigue el enlace a la lección correspondiente.</p><ul class="pr-kinds">${KINDS.map(kind => `<li><a href="${BASE}?kind=${kind}">${kindBadge(kind)} <span class="pr-kinds-n">${problems.filter(problem => problem.meta.kind === kind).length} tareas</span></a><p>${escapeHtml(KIND_SUMMARIES[kind])}</p></li>`).join('')}</ul><dl class="pr-stats" data-practice-stats data-ids="${escapeHtml(ids.join(' '))}"><div><dt>Resueltas</dt><dd data-stat="solved">0 / ${problems.length}</dd></div><div><dt>Intentadas</dt><dd data-stat="attempted">0</dd></div><div><dt>Racha</dt><dd data-stat="streak">0 días</dd></div>${counts.map(([level, count]) => `<div><dt>${DIFFICULTY_LABELS[level]}</dt><dd data-stat="${level}">0 / ${count}</dd></div>`).join('')}</dl><p class="pr-actions"><a class="pr-btn pr-btn-primary" href="${problems[0] ? problems[0].href : BASE}" data-continue hidden>Continuar</a><button class="pr-btn" type="button" data-random>Aleatoria sin resolver</button></p></header>`;
  const filters = `<form class="pr-filters" role="search" data-filters onsubmit="return false"><label class="pr-field pr-field-q"><span>Buscar</span><input type="search" name="q" autocomplete="off" spellcheck="false" placeholder="atención, Adam, BM25"></label><fieldset class="pr-field pr-chips"><legend>Tipo</legend><label><input type="radio" name="kind" value="" checked><span>Todas</span></label>${KINDS.map(kind => `<label><input type="radio" name="kind" value="${kind}"><span>${KIND_LABELS[kind]}</span></label>`).join('')}</fieldset><fieldset class="pr-field pr-chips"><legend>Dificultad</legend><label><input type="radio" name="difficulty" value="" checked><span>Todas</span></label>${DIFFICULTIES.map(level => `<label><input type="radio" name="difficulty" value="${level}"><span>${DIFFICULTY_LABELS[level]}</span></label>`).join('')}</fieldset><label class="pr-field"><span>Estado</span><select name="status">${optionList([['unsolved', 'Sin resolver'], ['attempted', 'Intentada'], ['solved', 'Resuelta']], 'Cualquier estado')}</select></label><label class="pr-field"><span>Fase</span><select name="phase">${optionList(phases.map(phase => [String(phase.number), `Fase ${String(phase.number).padStart(2, '0')}: ${phase.name_es || phase.name}`]), 'Todas las fases')}</select></label><label class="pr-field"><span>Ruta</span><select name="track">${optionList(tracks.map(track => [track.id, track.title]), 'Todas las rutas')}</select></label><label class="pr-field"><span>Etiqueta</span><select name="tag">${optionList(tags.map(tag => [tag, tagLabel(tag)]), 'Todas las etiquetas')}</select></label><button class="pr-btn pr-btn-quiet" type="reset">Limpiar</button></form>`;
  const list = `<section class="pr-section" aria-labelledby="problems"><div class="pr-section-head"><h2 id="problems">Problemas</h2><p class="pr-count" aria-live="polite" data-count>${problems.length} problemas</p></div><ol class="pr-list" data-list>${problems.map(rowHtml).join('')}</ol><p class="pr-empty" data-empty hidden>Ninguna tarea coincide con estos filtros.</p></section>`;
  const trackCards = tracks.map(track => `<li class="pr-track" data-track="${track.id}" data-ids="${escapeHtml(track.problems.map(problem => problem.id).join(' '))}"><a href="${track.href}"><span class="pr-track-name">${escapeHtml(track.title)}</span><span class="pr-track-sum">${escapeHtml(track.summary)}</span><span class="pr-track-meta"><span data-track-progress>0 / ${track.problems.length} resueltas</span><span class="pr-meter" aria-hidden="true"><span data-track-meter></span></span></span></a></li>`).join('');
  const trackSection = `<section class="pr-section" aria-labelledby="tracks"><div class="pr-section-head"><h2 id="tracks">Rutas</h2><p class="pr-count">${tracks.length} rutas</p></div><ol class="pr-tracks">${trackCards}</ol></section>`;
  const how = `<section class="pr-section pr-how" aria-labelledby="how"><h2 id="how">Cómo funciona</h2><ul><li><strong>Ejecutar</strong> comprueba tu código contra los ejemplos del enunciado.</li><li><strong>Enviar</strong> ejecuta todas las comprobaciones: los ejemplos, las propiedades que tiene cualquier respuesta correcta, los casos límite ocultos y una comparación con la solución de referencia.</li><li>Una tarea de entrenamiento dibuja tu curva de pérdida mientras se ejecuta y luego mide tu modelo con datos reservados. Un laboratorio compara tus respuestas con los números de una ejecución de referencia.</li><li>Una comprobación fallida muestra el valor esperado, tu valor y qué significa la comprobación.</li><li>Las pistas se abren de una en una. La solución y las notas se abren cuando apruebas.</li><li>Python se ejecuta en tu navegador con Pyodide. La primera ejecución descarga unos 15 MB y luego el navegador lo conserva. Tu código y tu progreso se quedan en este navegador. No hace falta ninguna cuenta.</li><li>Para trabajar sin conexión, clona el repositorio y ejecuta <code>python3 scripts/practice/run.py &lt;id&gt; my_answer.py</code>.</li></ul></section>`;
  return `<main id="main" class="pr-page pr-index" data-practice-index>${head}${filters}${list}${trackSection}${how}</main>`;
}

function trackMain(track, built) {
  const items = track.problems.map((problem, index) => `<li class="pr-track-step" data-id="${problem.id}"><span class="pr-step-n">${String(index + 1).padStart(2, '0')}</span><span class="pr-status" data-status-for="${problem.id}" aria-label="Sin empezar"></span><div class="pr-row-main"><a class="pr-row-title" href="${problem.href}">${escapeHtml(problem.meta.title)}</a><p class="pr-row-sum">${escapeHtml(problem.meta.summary)}</p><p class="pr-row-lesson">Lección: <a href="${lessonHref(problem.meta.lesson)}">${escapeHtml(problem.lessonTitle)}</a></p></div><div class="pr-row-side">${kindBadge(problem.meta.kind)} ${difficultyBadge(problem.meta.difficulty)} <span class="pr-row-min">${problem.meta.minutes} min</span></div></li>`).join('');
  const minutes = track.problems.reduce((sum, problem) => sum + problem.meta.minutes, 0);
  const others = built.tracks.filter(item => item.id !== track.id).map(item => `<a href="${item.href}">${escapeHtml(item.title)}</a>`).join('');
  return `<main id="main" class="pr-page pr-track-page" data-practice-track="${track.id}"><nav class="pr-crumbs" aria-label="Ruta de navegación"><ol><li><a href="${BASE}">Práctica</a></li><li>Rutas</li><li aria-current="page">${escapeHtml(track.title)}</li></ol></nav><header class="pr-index-head"><p class="pr-kicker">Ruta de práctica</p><h1>${escapeHtml(track.title)}</h1><p class="pr-lede">${escapeHtml(track.summary)} ${track.problems.length} problemas, unos ${minutes} minutos. Hazlos en orden: cada problema usa ideas de los problemas anteriores.</p><p class="pr-track-meta pr-track-meta-wide" data-track="${track.id}" data-ids="${escapeHtml(track.problems.map(problem => problem.id).join(' '))}"><span data-track-progress>0 / ${track.problems.length} resueltas</span><span class="pr-meter" aria-hidden="true"><span data-track-meter></span></span></p></header><ol class="pr-list pr-steps">${items}</ol><nav class="pr-other" aria-label="Otras rutas"><span>Otras rutas</span>${others}</nav></main>`;
}

function problemMain(problem, built, assets) {
  const { meta, phase } = problem;
  const index = built.problems.indexOf(problem);
  const previous = built.problems[index - 1];
  const next = built.problems[index + 1];
  const tracks = built.tracks.filter(track => meta.collections.includes(track.id));
  const checks = LAYERS.map(layer => problem.checks[layer]).reduce((sum, count) => sum + count, 0);
  const crumbs = `<nav class="pr-crumbs" aria-label="Ruta de navegación"><ol><li><a href="${BASE}">Práctica</a></li><li><a href="/phase/${phase.slug}">Fase ${String(phase.number).padStart(2, '0')}</a></li><li aria-current="page">${escapeHtml(meta.title)}</li></ol></nav>`;
  const tags = meta.tags.map(tag => `<a class="pr-tag" href="${BASE}?tag=${encodeURIComponent(tag)}">${escapeHtml(tagLabel(tag))}</a>`).join(' ');
  const links = [`<a href="${lessonHref(meta.lesson)}">Lección: ${escapeHtml(problem.lessonTitle)}</a>`];
  if (meta.cheatsheet) links.push(`<a href="/cheatsheets/${meta.cheatsheet}">Hoja de referencia</a>`);
  for (const track of tracks) links.push(`<a href="${track.href}">Ruta: ${escapeHtml(track.title)}</a>`);
  const head = `<header class="pr-prob-head">${crumbs}<h1>${escapeHtml(meta.title)}</h1><p class="pr-prob-meta">${kindBadge(meta.kind)} ${difficultyBadge(meta.difficulty)} <span>${meta.minutes} min</span> <span>${checks} comprobaciones</span>${meta.kind === 'train' ? ` <span>Presupuesto: ${meta.budget.steps} pasos</span> <span>Objetivo: ${escapeHtml(meta.target.metric)} ${escapeHtml(String(meta.target.value))}</span>` : ''} <span class="pr-status pr-status-wide" data-status-for="${meta.id}" aria-label="Sin empezar"></span></p><p class="pr-prob-tags">${tags}</p><p class="pr-prob-links">${links.join(' ')}</p></header>`;
  const statement = `<section class="pr-statement" aria-labelledby="statement"><h2 id="statement" class="pr-visually-hidden">Problema</h2>${problem.statementHtml}${meta.kind === 'research' ? citationHtml(meta.paper) : ''}</section>`;
  const hints = `<section class="pr-panel pr-hints" aria-labelledby="hints"><div class="pr-panel-head"><h2 id="hints">Pistas</h2><span class="pr-panel-count" data-hint-count>${problem.hintsHtml.length} pistas</span></div><ol class="pr-hint-list" data-hints></ol><button class="pr-btn" type="button" data-hint-next>Ver pista 1 de ${problem.hintsHtml.length}</button></section>`;
  const solution = `<section class="pr-panel pr-solution" aria-labelledby="solution"><div class="pr-panel-head"><h2 id="solution">Solución y notas</h2><span class="pr-lock" data-lock>Bloqueada</span></div><p class="pr-locked-note" data-locked-note>Supera todas las comprobaciones con Enviar para abrir la solución de referencia y las notas.</p><div data-solution hidden></div></section>`;
  const support = problem.files['support.py'] ? `<details class="pr-panel pr-support"><summary>Código proporcionado: support.py</summary><p>Tu código y las comprobaciones importan este módulo con <code>from support import ...</code>. No lo cambias tú.</p>${code.render(problem.files['support.py'], 'python', { label: 'support.py' })}</details>` : '';
  const local = `<details class="pr-panel pr-local"><summary>Ejecútalo en tu ordenador</summary><p>Clona el repositorio, instala numpy y ejecuta las mismas comprobaciones en una terminal:</p>${code.render(`python3 scripts/practice/run.py ${meta.id} my_answer.py\npython3 scripts/practice/run.py ${meta.id} my_answer.py --examples`, 'bash')}<p>Empieza <code>my_answer.py</code> a partir de <a href="${REPO}/blob/main/practice/${meta.id}/starter.py">starter.py</a>.</p></details>`;
  const pager = `<nav class="pr-pager" aria-label="Navegación de tareas">${previous ? `<a href="${previous.href}" rel="prev">← ${escapeHtml(previous.meta.title)}</a>` : '<span></span>'}<a href="${BASE}">Todas las tareas</a>${next ? `<a href="${next.href}" rel="next">${escapeHtml(next.meta.title)} →</a>` : '<span></span>'}</nav>`;
  const shortcuts = '<details class="pr-keys"><summary>Atajos de teclado</summary><dl><dt><kbd>Ctrl</kbd> <kbd>Enter</kbd></dt><dd>Ejecutar los ejemplos</dd><dt><kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>Enter</kbd></dt><dd>Enviar</dd><dt><kbd>Tab</kbd> / <kbd>Shift</kbd> <kbd>Tab</kbd></dt><dd>Sangrar o quitar sangría a las líneas</dd><dt><kbd>Esc</kbd> then <kbd>Tab</kbd></dt><dd>Sacar el foco del editor</dd><dt><kbd>Alt</kbd> <kbd>H</kbd></dt><dd>Ver la siguiente pista</dd></dl><p>En Mac, usa <kbd>Cmd</kbd> en lugar de <kbd>Ctrl</kbd>.</p></details>';
  const editor = `<section class="pr-work" aria-labelledby="editor-title"><div class="pr-toolbar"><h2 id="editor-title" class="pr-toolbar-title">Tu código</h2><span class="pr-runtime" data-runtime aria-live="polite">Python se carga en la primera ejecución</span><div class="pr-toolbar-actions"><button class="pr-btn" type="button" data-reset title="Reemplaza tu código con el inicial">Reiniciar</button><button class="pr-btn" type="button" data-run title="Ejecuta los ejemplos (Ctrl Enter)">Ejecutar</button><button class="pr-btn pr-btn-primary" type="button" data-submit title="Ejecuta todas las comprobaciones (Ctrl Shift Enter)">Enviar</button></div></div><div class="pr-editor" data-editor><pre class="pr-editor-view" aria-hidden="true"><code data-editor-view></code></pre><textarea class="pr-editor-input" data-editor-input spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off" aria-label="Editor de código Python" aria-describedby="editor-help">${escapeHtml(problem.files['starter.py'])}</textarea></div><p class="pr-editor-help" id="editor-help">Tu código se guarda en este navegador mientras escribes. <span class="pr-mobile-note">En un teléfono puedes leer y editar el código, pero las comprobaciones son más cómodas en un escritorio.</span></p>${shortcuts}${meta.kind === 'train' ? `<figure class="pr-curve" data-curve hidden><figcaption><span>Pérdida durante el entrenamiento</span><span data-curve-label></span></figcaption><svg viewBox="0 0 400 120" preserveAspectRatio="none" role="img" aria-label="Curva de pérdida"><polyline data-curve-line points="" fill="none" stroke="currentColor" stroke-width="1.5" vector-effect="non-scaling-stroke"></polyline></svg></figure>` : ''}<div class="pr-results" data-results aria-live="polite"><p class="pr-results-empty">Pulsa Ejecutar para comprobar los ejemplos, o Enviar para ejecutar todas las comprobaciones.</p></div></section>`;
  const page = `<div class="pr-layout"><div class="pr-left">${statement}${support}${hints}${solution}${local}</div><div class="pr-right">${editor}</div></div>`;
  const data = `${BASE}/data/${meta.id}.json?v=${problem.version}`;
  return `<main id="main" class="pr-page pr-problem" data-practice-problem="${meta.id}" data-version="${problem.version}" data-data="${data}" data-harness="${built.harnessHref}" data-worker="${assets.worker}" data-pyodide="${PYODIDE_BASE}" data-limit="${meta.time_limit_s}" data-kind="${meta.kind}"${meta.kind === 'train' ? ` data-budget="${meta.budget.steps}"` : ''} data-hints-total="${problem.hintsHtml.length}">${head}${page}${pager}</main>`;
}

function problemJsonLd(problem) {
  return {
    '@context': 'https://schema.org',
    '@type': 'LearningResource',
    name: problem.meta.title,
    description: problem.meta.summary,
    url: ORIGIN + problem.href,
    learningResourceType: KIND_TYPES[problem.meta.kind],
    educationalLevel: DIFFICULTY_LABELS[problem.meta.difficulty],
    teaches: [problem.meta.title].concat(problem.meta.tags.map(tagLabel)),
    interactivityType: 'active',
    programmingLanguage: 'Python',
    timeRequired: `PT${problem.meta.minutes}M`,
    keywords: problem.meta.tags.map(tagLabel).join(', '),
    inLanguage: 'es',
    isAccessibleForFree: true,
    isBasedOn: { '@type': 'LearningResource', name: problem.lessonTitle, url: `${ORIGIN}${lessonHref(problem.meta.lesson)}` },
    isPartOf: { '@type': 'Course', name: 'AI Engineering from Scratch', url: ORIGIN },
    ...(problem.meta.kind === 'research' ? { citation: { '@type': 'ScholarlyArticle', name: problem.meta.paper.title, author: problem.meta.paper.authors, datePublished: String(problem.meta.paper.year), url: problem.meta.paper.url } } : {}),
  };
}

function arxivId(url) {
  return url.replace('https://arxiv.org/abs/', '');
}

function problemMarkdown(problem) {
  const { meta } = problem;
  const facts = [`Tipo: ${KIND_LABELS[meta.kind]}`, `Dificultad: ${DIFFICULTY_LABELS[meta.difficulty]}`, `Tiempo: unos ${meta.minutes} minutos`];
  if (meta.kind === 'train') facts.push(`Presupuesto: ${meta.budget.steps} pasos`, `Objetivo: ${meta.target.metric} ${meta.target.value}`);
  const lines = [`# ${meta.title}`, '', `Página canónica: ${ORIGIN}${problem.href}`, '', `${meta.summary}`, '', facts.join(' · '), '', `Se enseña en la lección [${problem.lessonTitle}](${ORIGIN}${lessonHref(meta.lesson)}).`, '', problem.files['problem.md'].trim()];
  if (meta.kind === 'research') lines.push('', `Artículo de referencia: ${meta.paper.title}, ${meta.paper.authors}, ${meta.paper.year}, arXiv ${arxivId(meta.paper.url)}.`);
  lines.push('', '## Código inicial', '', '```python', problem.files['starter.py'].trim(), '```');
  lines.push('', '## Comprueba tu respuesta', '', `Abre ${ORIGIN}${problem.href} para ejecutar las comprobaciones en el navegador, o ejecútalas en un clon del repositorio:`, '', '```bash', `python3 scripts/practice/run.py ${meta.id} my_answer.py`, '```', '', `Las comprobaciones corren en cuatro capas: los ejemplos, propiedades que toda respuesta correcta cumple, casos límite ocultos y una comparación con salidas de referencia.`);
  lines.push('', `[Todas las tareas de práctica](${ORIGIN}${BASE}) | [Índice del currículo](${ORIGIN}/llms.txt)`, '');
  return lines.join('\n');
}

function indexMarkdown(built) {
  const lines = ['# Tareas de práctica de ingeniería de IA', '', `Página canónica: ${ORIGIN}${BASE}`, '', `${built.problems.length} tareas del curso AI Engineering from Scratch. Cada tarea ejecuta Python con numpy en el navegador, con comprobaciones en cuatro capas. Cada tarea enlaza con la lección que la enseña.`];
  for (const kind of KINDS) {
    const list = built.problems.filter(problem => problem.meta.kind === kind);
    if (!list.length) continue;
    lines.push('', `## ${KIND_LABELS[kind]} (${list.length})`, '', KIND_SUMMARIES[kind], '');
    for (const problem of list) lines.push(`- [${problem.meta.title}](${ORIGIN}${problem.href}) (${DIFFICULTY_LABELS[problem.meta.difficulty].toLowerCase()}): ${problem.meta.summary}`);
  }
  lines.push('', '## Rutas', '');
  for (const track of built.tracks) lines.push(`- [${track.title}](${ORIGIN}${track.href}): ${track.summary} ${track.problems.length} tareas.`);
  lines.push('', `[Índice del currículo](${ORIGIN}/llms.txt)`, '');
  return lines.join('\n');
}

function trackMarkdown(track) {
  const lines = [`# ${track.title}`, '', `Página canónica: ${ORIGIN}${track.href}`, '', track.summary, ''];
  track.problems.forEach((problem, index) => lines.push(`${index + 1}. [${problem.meta.title}](${ORIGIN}${problem.href}) (${KIND_LABELS[problem.meta.kind]}, ${DIFFICULTY_LABELS[problem.meta.difficulty].toLowerCase()}): ${problem.meta.summary}`));
  lines.push('', `[Todas las tareas de práctica](${ORIGIN}${BASE})`, '');
  return lines.join('\n');
}

function problemData(problem) {
  return {
    id: problem.id,
    version: problem.version,
    title: problem.meta.title,
    entry: problem.meta.entry,
    limit: problem.meta.time_limit_s,
    starter: problem.files['starter.py'],
    tests: problem.files['tests.py'],
    fixtures: problem.files['fixtures.json'],
    hints: problem.hintsHtml,
    layers: problem.checks,
    kind: problem.meta.kind,
    support: problem.files['support.py'],
  };
}

function solutionData(problem) {
  return { id: problem.id, version: problem.version, solution: problem.files['solution.py'], notes: problem.notesHtml };
}

function practiceMap(built) {
  const lessons = {};
  for (const problem of built.problems) {
    (lessons[problem.meta.lesson] = lessons[problem.meta.lesson] || []).push({ id: problem.id, title: problem.meta.title, href: problem.href, difficulty: problem.meta.difficulty });
  }
  return { lessons };
}

function buildPractice({ root = REPO_ROOT, siteDir = __dirname } = {}) {
  const built = loadPractice(root);
  if (built.errors.length) throw new Error(`Practice problems have errors. Run python3 scripts/practice/validate.py for the full report.\n${built.errors.join('\n')}`);
  const harness = read(path.join(root, SOURCE_DIR, '_harness', 'practice_check.py'));
  built.harness = harness;
  built.harnessHref = `${BASE}/practice_check.py?v=${sha(harness)}`;
  const worker = `/practice-worker.js?v=${sha(read(path.join(siteDir, 'practice-worker.js')))}`;
  const assets = { head: versionHtml(HEAD_ASSETS, siteDir), body: versionHtml(BODY_ASSETS, siteDir), worker };
  const pages = [{
    file: 'index.html',
    href: BASE,
    html: shell({ title: 'Problemas de práctica - AI Engineering from Scratch', description: `${built.problems.length} problemas de práctica de las lecciones del curso. Escribe pérdidas, optimizadores, atención, muestreo y código de recuperación, y compruébalo en tu navegador.`, href: BASE, main: indexMain(built), bodyClass: 'pr-body', jsonLd: { '@context': 'https://schema.org', '@type': 'ItemList', name: 'Problemas de práctica', itemListElement: built.problems.map((problem, index) => ({ '@type': 'ListItem', position: index + 1, url: ORIGIN + problem.href, name: problem.meta.title })) } }, assets),
  }];
  for (const track of built.tracks) {
    pages.push({ file: `tracks/${track.id}.html`, href: track.href, html: shell({ title: `Ruta de práctica: ${track.title} - AI Engineering from Scratch`, description: `${track.summary} ${track.problems.length} problemas de práctica que se ejecutan en tu navegador.`, href: track.href, main: trackMain(track, built), bodyClass: 'pr-body' }, assets) });
  }
  for (const problem of built.problems) {
    pages.push({ file: `${problem.id}.html`, href: problem.href, html: shell({ title: `${problem.meta.title} - Práctica - AI Engineering from Scratch`, description: `${problem.meta.summary} Un problema de práctica de dificultad ${DIFFICULTY_LABELS[problem.meta.difficulty].toLowerCase()} de la lección ${problem.lessonTitle}.`, href: problem.href, main: problemMain(problem, built, assets), bodyClass: 'pr-body pr-body-problem', jsonLd: problemJsonLd(problem) }, assets) });
  }
  const files = new Map(pages.map(page => [page.file, page.html]));
  files.set('practice_check.py', harness);
  for (const problem of built.problems) {
    files.set(`data/${problem.id}.json`, `${JSON.stringify(problemData(problem))}\n`);
    files.set(`data/${problem.id}.solution.json`, `${JSON.stringify(solutionData(problem))}\n`);
  }
  built.pages = pages;
  built.files = files;
  built.markdown = new Map([['index.md', indexMarkdown(built)]].concat(built.tracks.map(track => [`tracks/${track.id}.md`, trackMarkdown(track)]), built.problems.map(problem => [`${problem.id}.md`, problemMarkdown(problem)])));
  built.map = practiceMap(built);
  return built;
}

function writePractice({ root = REPO_ROOT, siteDir = __dirname } = {}) {
  const built = buildPractice({ root, siteDir });
  const outDir = path.join(siteDir, OUTPUT_DIR);
  const markdownDir = path.join(siteDir, 'agent-pages', OUTPUT_DIR);
  const targets = new Map(Array.from(built.files, ([file, body]) => [path.join(outDir, file), body]).concat(Array.from(built.markdown, ([file, body]) => [path.join(markdownDir, file), body])));
  const walk = dir => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        if (!fs.readdirSync(full).length) fs.rmdirSync(full);
      } else if (!targets.has(full)) {
        fs.unlinkSync(full);
      }
    }
  };
  for (const dir of [outDir, markdownDir]) if (fs.existsSync(dir)) walk(dir);
  for (const [file, body] of targets) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, body);
  }
  fs.writeFileSync(path.join(siteDir, 'practice-map.json'), `${JSON.stringify(built.map)}\n`, 'utf8');
  return built;
}

function solutionLines(problem) {
  return problem.files['solution.py'].split('\n').map(line => line.trim()).filter(line => line.length >= 18 && !/^(?:def |import |from |raise NotImplementedError)/.test(line));
}

function pageText(html) {
  return html.replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, '\u00a0').replace(/&amp;/g, '&');
}

function checkPractice(built) {
  const problems = [];
  for (const problem of built.problems) {
    const page = built.pages.find(item => item.href === problem.href);
    const text = pageText(page.html);
    const starter = new Set(problem.files['starter.py'].split('\n').map(line => line.trim()));
    const lines = solutionLines(problem).filter(line => !starter.has(line));
    for (const line of lines) {
      if (page.html.includes(line) || page.html.includes(escapeHtml(line)) || text.includes(line)) problems.push(`${problem.href}: the page HTML shows a solution line: ${line}`);
    }
    const shipped = [problem.files['tests.py'], problem.files['hints.md']].join('\n').split('\n').map(line => line.trim());
    for (let i = 0; i + 2 < lines.length; i++) {
      const at = shipped.indexOf(lines[i]);
      if (at >= 0 && shipped[at + 1] === lines[i + 1] && shipped[at + 2] === lines[i + 2]) problems.push(`${problem.id}: tests.py or hints.md holds three solution lines in a row: ${lines[i]}`);
    }
    if (problem.notesHtml.length > 40 && page.html.includes(problem.notesHtml)) problems.push(`${problem.href}: the page HTML shows the notes`);
  }
  return problems;
}

async function main(argv) {
  await code.init();
  if (argv.includes('--check')) {
    const built = buildPractice();
    const second = buildPractice();
    const digest = value => sha(Array.from(value.files).map(([file, body]) => `${file}\n${body}`).join('\n'));
    const problems = checkPractice(built);
    if (digest(built) !== digest(second)) problems.push('two builds of the same input gave different bytes');
    console.log(`Checked ${built.problems.length} practice problems and ${built.tracks.length} tracks.`);
    for (const problem of problems) console.error(`  ${problem}`);
    return problems.length ? 1 : 0;
  }
  const built = writePractice();
  console.log(`Wrote ${built.problems.length} practice problems and ${built.tracks.length} tracks to site/${OUTPUT_DIR}/`);
  return 0;
}

if (require.main === module) {
  main(process.argv.slice(2)).then(status => { process.exitCode = status; }, error => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = { loadPractice, buildPractice, writePractice, checkPractice, pageText, practiceMap, hintList, countChecks, PYODIDE_VERSION, PYODIDE_BASE, BASE };
