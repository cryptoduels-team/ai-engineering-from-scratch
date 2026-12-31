'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const SKILLS = path.join(ROOT, 'skills');
const OUT = path.join(__dirname, 'skills.html');
const MARKDOWN = path.join(__dirname, 'skills.md');
const ORIGIN = 'https://aiengineeringfromscratch.com';
const REPO = 'rohitg00/ai-engineering-from-scratch';
const GITHUB = `https://github.com/${REPO}`;
const AGENTS = 'Claude, Cursor, Codex, OpenClaw, Hermes o cualquier agente que lea SKILL.md';

const GROUPS = [
  {
    id: 'start',
    title: 'Empieza',
    when: 'Úsalas una vez, el primer día con el curso.',
    skills: {
      'start-learning': { line: 'Pregunta por tus objetivos y tu tiempo, ejecuta el quiz de nivel y escribe un plan de estudio que siguen las demás skills.', say: ['start learning', 'set up the course'], writes: 'LEARNING.md' },
      'find-your-level': { line: 'Un quiz corto y adaptativo que te dice en qué fase empezar y qué lecciones puedes saltarte.', say: ['find my level', 'where should I start'], writes: 'Nada. Imprime un punto de partida.' },
      'course-guide': { line: 'Dale un tema, una pregunta o un error. Nombra las lecciones que lo enseñan y el siguiente comando a ejecutar.', say: ['which lesson covers RAG', 'I am stuck on attention'], writes: 'Nada. Te señala lecciones.' },
    },
  },
  {
    id: 'learn',
    title: 'Aprende y practica',
    when: 'Úsalas en cada sesión. Leen y actualizan tu plan.',
    skills: {
      learn: { line: 'Enseña tu siguiente lección sección por sección en el terminal, hace preguntas y registra lo que terminaste.', say: ['/learn', 'teach me the next lesson'], writes: 'LEARNING.md' },
      'lesson-screen': { line: 'Abre una pantalla en tu navegador junto al terminal. Muestra la figura de la lección en cada paso y traza el código con valores reales. También construye una figura para tu lección mientras aprendes, de un blueprint a un modelo 3D. Tras el quiz, escribe una página de práctica con un ejercicio cronometrado y repaso espaciado. Sin un navegador local, te da la página de la lección.', say: ['open the lesson screen', 'build a figure for this lesson'], writes: 'Una carpeta .lesson-screen con cada pantalla que mostró' },
      'check-understanding': { line: 'Te hace un quiz de una fase y te dice qué lecciones releer antes de seguir.', say: ['quiz me on phase 3', 'check my understanding'], writes: 'Nada. Imprime tu puntuación y qué repasar.' },
      'build-project': { line: 'Guía una etapa de un proyecto del curso por sesión. Solo da pistas. Tú escribes el código y ejecutas el corrector de la etapa.', say: ['build a project', 'continue my project'], writes: 'PROJECTS-LEARNING.md' },
    },
  },
  {
    id: 'paths',
    title: 'Rutas enfocadas',
    when: 'Úsalas para estudiar un tema lección a lección.',
    skills: {
      'learn-mcp': { line: 'Una lección cada vez por la ruta del Model Context Protocol: clientes, servidores, transportes, seguridad, pasarelas y conformidad.', say: ['teach me MCP', 'continue the MCP path'], writes: 'MCP-LEARNING.md' },
      'learn-agent-skills': { line: 'Una lección cada vez por la ruta de Agent Skills: escribir, encontrar, ejecutar, asegurar, testear, empaquetar y portar skills.', say: ['teach me agent skills', 'continue the skills path'], writes: 'AGENT-SKILLS-LEARNING.md' },
      'learn-reverse-engineering': { line: 'Una lección cada vez por la ruta de Reverse Engineering: leer un programa compilado que construiste, decodificarlo, extraerlo, registrar evidencia y demostrar una reconstrucción igual.', say: ['teach me reverse engineering', 'continue the reverse engineering path'], writes: 'REVERSE-ENGINEERING-LEARNING.md' },
    },
  },
  {
    id: 'certify',
    title: 'Preparación de certificaciones',
    when: 'Úsalas para prepararte para un examen con lecciones, labs y práctica cronometrada.',
    skills: {
      'claude-certification': { line: 'Tutor para las cuatro vías independientes de certificación de Claude: elige una vía, aprende lección a lección, ejecuta labs y haz exámenes de práctica.', say: ['prepare for the Claude certification', 'resume my certification'], writes: 'CLAUDE-CERTIFICATION.md' },
      'mcpa-certification': { line: 'Tutor para el examen Model Context Protocol Associate: lecciones, labs prácticos y preguntas de práctica con feedback.', say: ['prepare for MCPA', 'MCPA practice exam'], writes: 'MCPA-CERTIFICATION.md' },
    },
  },
  {
    id: 'interview',
    title: 'Práctica de entrevista',
    when: 'Úsala para practicar una entrevista de ingeniería de IA, una pregunta o un incidente cada vez.',
    skills: {
      'interview-prep': { line: 'Hace una pregunta de entrevista o un escenario de incidente y espera tu respuesta. Luego califica la respuesta contra el banco de entrevistas, hace preguntas de seguimiento de una en una y envía cada hueco a la lección o sección del manual que la enseña.', say: ['mock interview', 'run an incident scenario'], writes: 'INTERVIEW-LEARNING.md' },
    },
  },
  {
    id: 'make',
    title: 'Crea figuras y manuales',
    when: 'Úsalas para crear figuras y manuales que encajen con este sitio.',
    skills: {
      'course-style': { line: 'Colores para claro y oscuro, fuentes, etiquetas de figuras y las reglas de inglés técnico sencillo. Las demás skills de este grupo la leen.', say: ['use the course style', 'check this text for plain English'], writes: 'Nada. Las demás skills la leen.' },
      'blueprint-figure': { line: 'Figuras SVG estáticas para lecciones, READMEs y manuales. Tiene nueve tipos de figura, reglas de color y comprobaciones de tamaño y solape de etiquetas.', say: ['draw a figure of the request path', 'make FIG_012 for this lesson'], writes: 'Un archivo SVG' },
      'motion-figure': { line: 'Figuras animadas e interactivas: animaciones SVG, widgets con slider, figuras con controles y un resultado calculado, y bandas dither como la del principio de esta página.', say: ['animate this concept', 'show how this system works'], writes: 'Una figura de lección, una figura independiente o una banda dither' },
      'isometric-explainer': { line: 'Una máquina isométrica interactiva que muestra un proceso paso a paso. La gobierna un modelo de estados testeado. Los controles permiten romper una parte y ver qué falla.', say: ['explain how a cache evicts entries as a machine', 'make an isometric explainer for this lesson'], writes: 'Una página HTML independiente y su fuente' },
      'write-manual': { line: 'Un manual largo sobre una herramienta en una versión fijada, con fuentes, índice, capturas offline de cada listado, figuras y una auditoría.', say: ['write a manual for this tool', 'start a 101 manual'], writes: 'Una carpeta de manual: manual.json, secciones, figuras, capturas' },
    },
  },
];

const LOADER = [
  { say: 'find my level', skill: 'find-your-level', refs: ['references/answer-key.md'] },
  { say: 'teach me MCP', skill: 'learn-mcp', refs: [] },
  { say: 'draw a figure of the request path', skill: 'blueprint-figure', refs: ['references/kinds.md', 'references/grammar.md', 'references/checks.md'] },
  { say: 'write a manual for this tool', skill: 'write-manual', refs: ['references/manual-json.md', 'references/section-template.md', 'references/research-and-sources.md', 'references/prose-rules.md'] },
];

const tokens = (text) => Math.round(Buffer.byteLength(text, 'utf8') / 4);

function description(text) {
  const head = /^---\n([\s\S]*?)\n---/.exec(text.replace(/\r\n/g, '\n'))[1].split('\n');
  const start = head.findIndex((line) => /^description:/.test(line));
  if (start < 0) return '';
  const inline = head[start].replace(/^description:\s*/, '');
  if (inline && !/^[>|][-+]?$/.test(inline)) return inline.replace(/^["']|["']$/g, '');
  const lines = [];
  for (let i = start + 1; i < head.length && /^\s+\S/.test(head[i]); i++) lines.push(head[i].trim());
  return lines.join(' ');
}

function loaderData() {
  const order = GROUPS.flatMap((group) => Object.keys(group.skills));
  const skills = order.map((name) => {
    const text = fs.readFileSync(path.join(SKILLS, name, 'SKILL.md'), 'utf8');
    return { name, tokens: tokens(`name: ${name}\ndescription: ${description(text)}`) };
  });
  let full = 0;
  for (const name of order) {
    const walk = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const file = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(file);
        else if (entry.name.endsWith('.md')) full += tokens(fs.readFileSync(file, 'utf8'));
      }
    };
    walk(path.join(SKILLS, name));
  }
  const requests = LOADER.map((ask) => {
    const text = fs.readFileSync(path.join(SKILLS, ask.skill, 'SKILL.md'), 'utf8');
    const body = text.replace(/^---\n[\s\S]*?\n---\n?/, '');
    const files = [{ path: `${ask.skill}/SKILL.md`, tokens: tokens(body) }].concat(ask.refs.map((ref) => ({ path: ref, tokens: tokens(fs.readFileSync(path.join(SKILLS, ask.skill, ref), 'utf8')) })));
    return { say: ask.say, skill: ask.skill, files };
  });
  return { skills, requests, full };
}

function loaderFigure() {
  const data = loaderData();
  const always = data.skills.reduce((sum, skill) => sum + skill.tokens, 0);
  const asks = data.requests.map((ask, i) => `<button type="button" class="sl-ask" data-ask="${i}" aria-pressed="${i === 0}">${escape(ask.say)}</button>`).join('');
  const rows = data.skills.map((skill) => `<li data-skill="${skill.name}"><span>${skill.name}</span><b>${skill.tokens}</b></li>`).join('');
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return `<div class="sk-example sk-example--live"><figure class="sl" data-skill-loader>
            <div class="sl-head"><span>Skill loader · una sesión de agente</span><button type="button" class="sl-replay">Repetir</button></div>
            <p class="sl-note">Elige una petición. El agente siempre mantiene el nombre y la descripción de cada skill. Lee un SKILL.md completo y después las referencias que nombra, solo cuando una petición coincide.</p>
            <div class="sl-asks" role="group" aria-label="Peticiones">${asks}</div>
            <div class="sl-pane"><h4><span>Cargado siempre</span><span>${data.skills.length} descripciones · ${always.toLocaleString('en-US')} tokens</span></h4><ol class="sl-always">${rows}</ol></div>
            <div class="sl-pane"><h4><span>Cargado para esta petición</span><span data-loaded-total></span></h4><ol class="sl-loaded" data-loaded></ol></div>
            <div class="sl-meter"><p><span>Contexto usado</span><span data-meter-label></span></p><div class="sl-track"><i data-meter></i></div></div>
            <p class="sl-verdict" data-verdict aria-live="polite"></p>
            <script type="application/json" class="sl-data">${json}</script>
          </figure><span>En vivo: elige una petición. Los recuentos de tokens son los bytes de los archivos divididos entre 4, leídos de los archivos reales de skills.</span></div>`;
}

const EXAMPLES = {
  'isometric-explainer': () => `<a class="sk-example" href="inside-an-ai-agent.html"><img class="sk-light" src="anatomy/inside-an-ai-agent-machine.png" width="2400" height="1260" loading="lazy" decoding="async" alt="Una máquina isométrica de procesamiento de tarjetas que muestra cómo un agente de IA maneja una petición."><img class="sk-dark" src="anatomy/inside-an-ai-agent-machine-dark.png" width="2400" height="1260" loading="lazy" decoding="async" alt=""><span>Hecho con ella: Inside an AI Agent →</span></a>`,
  'blueprint-figure': () => {
    const svg = fs.readFileSync(path.join(ROOT, 'manuals', 'a2a-101', 'figures', 'fig-four-parts.svg'), 'utf8').replace(/<\?xml[^>]*>/, '');
    return `<a class="sk-example sk-example--svg" href="manuals.html">${svg}<span>Hecho con ella: una figura del manual A2A 101 →</span></a>`;
  },
  'motion-figure': loaderFigure,
  'write-manual': () => `<a class="sk-example sk-example--text" href="manuals.html"><strong>Manuales</strong><span>Hay dos manuales publicados. Cada uno cubre una versión fijada. Leerlos →</span></a>`,
  'course-style': () => `<div class="sk-example sk-swatches" aria-label="Colores del curso"><i style="background:var(--bg)"></i><i style="background:var(--bg-surface)"></i><i style="background:var(--ink)"></i><i style="background:var(--blueprint)"></i><i style="background:var(--warn)"></i><span>Papel, superficie, tinta, blueprint, warning. Los dos temas.</span></div>`,
};

const escape = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function frontmatter(file) {
  const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const match = /^---\n([\s\S]*?)\n---/.exec(text);
  if (!match) throw new Error(`${file}: no frontmatter`);
  const name = /^name:\s*(.+)$/m.exec(match[1]);
  const version = /^version:\s*(.+)$/m.exec(match[1]);
  return { name: name ? name[1].trim() : '', version: version ? version[1].trim() : '' };
}

function loadSkills() {
  const folders = fs.readdirSync(SKILLS).filter((name) => fs.existsSync(path.join(SKILLS, name, 'SKILL.md'))).sort();
  const listed = new Set(GROUPS.flatMap((group) => Object.keys(group.skills)));
  const missing = folders.filter((name) => !listed.has(name));
  const extra = [...listed].filter((name) => !folders.includes(name));
  if (missing.length || extra.length) throw new Error(`skills page out of sync. No card: ${missing.join(', ') || 'none'}. No folder: ${extra.join(', ') || 'none'}`);
  const meta = {};
  for (const name of folders) {
    const fm = frontmatter(path.join(SKILLS, name, 'SKILL.md'));
    if (fm.name !== name) throw new Error(`skills/${name}/SKILL.md: name is "${fm.name}"`);
    meta[name] = fm;
  }
  return meta;
}

function countArtifacts() {
  let skills = 0;
  let prompts = 0;
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (path.basename(path.dirname(full)) === 'outputs') {
        if (/^skill-.*\.md$/.test(entry.name)) skills += 1;
        if (/^prompt-.*\.md$/.test(entry.name)) prompts += 1;
      }
    }
  };
  walk(path.join(ROOT, 'phases'));
  return { skills, prompts };
}

function card(name, info, meta) {
  const install = `npx skills add ${REPO} --skill ${name}`;
  const example = EXAMPLES[name] ? EXAMPLES[name]() : '';
  return `<article class="sk-card${example ? ' sk-card--example' : ''}" id="${name}">
          <header><h3><code>/${name}</code></h3><span class="sk-version">v${escape(meta.version || '1.0.0')}</span></header>
          <p class="sk-line">${escape(info.line)}</p>
          <dl>
            <dt>Di <span title="Las habilidades reconocen estas frases exactas en inglés">(en inglés)</span></dt><dd>${info.say.map((phrase) => `<q>${escape(phrase)}</q>`).join(' ')}</dd>
            <dt>Escribe</dt><dd>${escape(info.writes)}</dd>
          </dl>
          ${example}
          <footer>
            <button type="button" class="sk-copy" data-copy="${escape(install)}" aria-label="Copiar el comando de instalación de ${name}">Copiar instalación</button>
            <a href="${GITHUB}/blob/main/skills/${name}/SKILL.md" target="_blank" rel="noopener">Leer SKILL.md ↗</a>
          </footer>
        </article>`;
}

function build() {
  const meta = loadSkills();
  const total = Object.keys(meta).length;
  const artifacts = countArtifacts();
  const install = `npx skills add ${REPO}`;
  const nav = GROUPS.map((group, i) => `<a href="#${group.id}"><span>${String(i + 1).padStart(2, '0')}</span>${group.title}</a>`).join('') + `<a href="#artifacts"><span>${String(GROUPS.length + 1).padStart(2, '0')}</span>Artefactos de lecciones</a>`;
  const sections = GROUPS.map((group, i) => `
      <section class="sk-group" id="${group.id}" aria-labelledby="${group.id}-title">
        <div class="sk-group-head">
          <span class="sk-num">${String(i + 1).padStart(2, '0')}</span>
          <div><h2 id="${group.id}-title">${group.title}</h2><p>${group.when}</p></div>
        </div>
        <div class="sk-cards">
        ${Object.entries(group.skills).map(([name, info]) => card(name, info, meta[name])).join('\n        ')}
        </div>
      </section>`).join('');

  const html = `<!DOCTYPE html>
<html lang="es" data-theme="light">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Skills - AI Engineering from Scratch</title>
  <link rel="icon" href="/favicon.ico" sizes="48x48">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <meta name="description" content="Skills for your coding agent from AI Engineering from Scratch. They start the course, teach lessons, prepare you for certifications, and make figures and manuals.">
  <link rel="canonical" href="${ORIGIN}/skills.html">
  <link rel="alternate" type="text/markdown" href="${ORIGIN}/skills.md">
  <meta property="og:title" content="Skills · AI Engineering from Scratch">
  <meta property="og:description" content="${total} skills for your coding agent: course lessons, level tests, certification prep, and figure and manual tools.">
  <meta property="og:image" content="${ORIGIN}/og/page/skills.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="Skills for your coding agent - AI Engineering from Scratch">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="${ORIGIN}/og/page/skills.png">
  <meta name="twitter:image:alt" content="Skills for your coding agent - AI Engineering from Scratch">
  <meta property="og:url" content="${ORIGIN}/skills.html">
  <meta property="og:type" content="website">
  <meta name="twitter:title" content="Skills · AI Engineering from Scratch">
  <meta name="twitter:description" content="${total} skills for your coding agent: course lessons, level tests, certification prep, and figure and manual tools.">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=VT323&family=Source+Serif+4:ital,opsz,wght@0,8..60,400..700;1,8..60,400..700&family=JetBrains+Mono:wght@400;500;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="style.css?v=20261015a">
  <script>
    (function () {
      var root = document.documentElement;
      var stored = '';
      try { stored = localStorage.getItem('theme') || ''; } catch (_) {}
      root.setAttribute('data-theme', stored || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
    })();
  </script>
  <style>${fs.readFileSync(path.join(ROOT, 'manuals', '_shared', 'tokens.css'), 'utf8')}${fs.readFileSync(path.join(__dirname, 'skills.css'), 'utf8')}</style>
</head>
<body>
  <a href="#main" class="skip-link">Saltar al contenido</a>
  <header class="site-header">
    <div class="header-inner">
      <a href="index.html" class="logo"><span class="logo-icon" aria-hidden="true"></span> AI / FROM SCRATCH</a>
      <nav class="header-nav">
        <a href="index.html#contents">Contenido</a>
        <a href="catalog.html">Catálogo</a>
        <a href="skills.html">Skills</a>
        <a href="roadmap.html">Hoja de ruta</a>
        <a href="glossary.html">Glosario</a>
        <a href="about.html">Acerca de</a>
        <a href="${GITHUB}" target="_blank" rel="noopener" class="header-github">GitHub <span class="star-count" data-loading="true" aria-label="Estrellas en GitHub">…</span></a>
      </nav>
      <button class="theme-toggle" id="themeToggle" aria-label="Cambiar tema" type="button"><span class="theme-icon" id="themeIcon">N</span></button>
    </div>
  </header>

  <main id="main" class="sk">
    <section class="sk-hero container">
      <div class="dither sk-band" data-seed="skills" data-label="${total} skills · para tu agente" aria-hidden="true"></div>
      <p class="sk-eyebrow">FIG_SKL · Skills para tu agente</p>
      <h1>Skills</h1>
      <p class="sk-lede">Una skill es un archivo corto de instrucciones. Tu agente la lee cuando tu petición coincide con la skill y luego sigue sus pasos. Estas ${total} skills enseñan el curso, prueban tu nivel y crean figuras y manuales.</p>
      <div class="sk-install">
        <div class="sk-install-bar"><span>Instalar las ${total}</span><button type="button" class="sk-copy" data-copy="${escape(install)}">Copiar</button></div>
        <pre><code>${escape(install)}</code></pre>
        <p>Una sola skill: añade <code>--skill &lt;nombre&gt;</code>. Para listarlas primero: añade <code>--list</code>. Funciona con ${AGENTS}.</p>
      </div>
      <nav class="sk-index" aria-label="Grupos de habilidades">${nav}</nav>
    </section>

    <div class="container">${sections}

      <section class="sk-group" id="artifacts" aria-labelledby="artifacts-title">
        <div class="sk-group-head">
          <span class="sk-num">${String(GROUPS.length + 1).padStart(2, '0')}</span>
          <div><h2 id="artifacts-title">Artefactos de lecciones</h2><p>Muchas lecciones terminan con un archivo de skill o prompt. Puedes instalarlas por fase o por etiqueta.</p></div>
        </div>
        <div class="sk-artifacts">
          <p><strong>${artifacts.skills} skills y ${artifacts.prompts} prompts</strong> viven junto a las lecciones que los enseñan, bajo <code>phases/**/outputs/</code>. Clona el repo y luego copia los que quieras a la carpeta de skills de tu agente.</p>
          <pre><code>python3 scripts/install_skills.py ~/.claude/skills --phase 14
python3 scripts/install_skills.py ~/.cursor/skills --tag rag
python3 scripts/install_skills.py .skills --type all --dry-run</code></pre>
          <p><a href="catalog.html">Explora las lecciones en el catálogo →</a></p>
        </div>
      </section>

      <section class="sk-how" aria-labelledby="how-title">
        <h2 id="how-title">Pide una figura</h2>
        <p>Dile a la skill qué debe entender el lector y dónde va la figura: una lección, un README, un manual o una página independiente. Da números reales si los tienes. La figura calcula después su resultado a partir de esos números.</p>
        <p>Ejemplo: <q>Make a figure for the skills lesson that shows how an agent loads a skill. Use the real file sizes.</q></p>
      </section>

      <section class="sk-cta">
        <p>Cómo encuentran y cargan skills los agentes</p>
        <a class="sk-btn sk-btn--primary" href="lesson?path=phases%2F13-tools-and-protocols%2F22-skills-and-agent-sdks">Leer la lección</a>
        <a class="sk-btn" href="${GITHUB}/tree/main/skills" target="_blank" rel="noopener">Todas las skills en GitHub ↗</a>
      </section>
    </div>
  </main>

  <footer class="site-footer">
    <div class="container footer-inner">
      <p>© 2026 · código abierto · gratis para siempre</p>
      <div class="footer-links">
        <a href="${GITHUB}" target="_blank" rel="noopener">GitHub</a>
        <a href="about.html">Acerca de</a>
        <a href="catalog.html">Catálogo</a>
        <a href="skills.html">Skills</a>
        <a href="glossary.html">Glosario</a>
        <a href="${GITHUB}/issues/new/choose" target="_blank" rel="noopener">Reportar</a>
        <a href="sponsors.html">Patrocina el proyecto</a>
      </div>
    </div>
  </footer>
  <script>
    (function () {
      var root = document.documentElement;
      var icon = document.getElementById('themeIcon');
      var sync = function () { if (icon) icon.textContent = root.getAttribute('data-theme') === 'light' ? 'N' : 'D'; };
      sync();
      document.getElementById('themeToggle').addEventListener('click', function () {
        var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
        root.setAttribute('data-theme', next);
        try { localStorage.setItem('theme', next); } catch (_) {}
        sync();
      });
      document.addEventListener('click', function (event) {
        var button = event.target.closest('[data-copy]');
        if (!button) return;
        var done = function () { var label = button.textContent; button.textContent = 'Copiado'; setTimeout(function () { button.textContent = label; }, 1400); };
        if (navigator.clipboard) navigator.clipboard.writeText(button.getAttribute('data-copy')).then(done, function () {});
      });
    })();
  </script>
  <script src="header.js?v=20261207d" defer></script>
  <script src="dither.js?v=20261013a" defer></script>
  <script src="skills-demo.js?v=20261013a" defer></script>
</body>
</html>
`;
  fs.writeFileSync(OUT, html);
  fs.writeFileSync(MARKDOWN, markdown(meta, artifacts));
  return { total, artifacts };
}

function markdown(meta, artifacts) {
  const lines = ['# Skills · AI Engineering from Scratch', '', `Página canónica: ${ORIGIN}/skills.html`, '', `Instala todas las skills: \`npx skills add ${REPO}\`. Una sola skill: añade \`--skill <nombre>\`. Funciona con ${AGENTS}.`, ''];
  GROUPS.forEach((group, i) => {
    lines.push(`## ${String(i + 1).padStart(2, '0')} ${group.title}`, '', group.when, '');
    for (const [name, info] of Object.entries(group.skills)) {
      lines.push(`### ${name} (v${meta[name].version || '1.0.0'})`, '', info.line, '', `- Di: ${info.say.map((phrase) => `"${phrase}"`).join(', ')}`, `- Escribe: ${info.writes}`, `- Instala: \`npx skills add ${REPO} --skill ${name}\``, `- Fuente: ${GITHUB}/blob/main/skills/${name}/SKILL.md`, '');
    }
  });
  lines.push(`## ${String(GROUPS.length + 1).padStart(2, '0')} Artefactos de lecciones`, '', `${artifacts.skills} skills y ${artifacts.prompts} prompts viven en \`phases/**/outputs/\`. Instala con \`python3 scripts/install_skills.py <target> --phase <n>\` o \`--tag <tag>\`.`, '');
  return lines.join('\n');
}

if (require.main === module) {
  const result = build();
  console.log(`Wrote skills.html and skills.md: ${result.total} skills, ${result.artifacts.skills} lesson skills, ${result.artifacts.prompts} prompts.`);
}

module.exports = { GROUPS, LOADER, build, loadSkills, loaderData };
