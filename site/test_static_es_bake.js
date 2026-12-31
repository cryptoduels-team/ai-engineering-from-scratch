// node --test site/test_static_es_bake.js — residual EN en HTML horneado (T9/S6).
// Base: probe del verify de estáticas (handoff T9). Ajustes del writer documentados
// inline: el índice del glosario se hornea EN→ES en build.js (B1), los aria de
// index/learning-paths se hornean en ES directamente (B2/B3; i18n/es/ui.json está
// fuera de la superficie de T9), y el aria de estrellas de header.js se hornea en
// ES (B4) en vez de mapearse por diccionario.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const site = p => fs.readFileSync(path.join(__dirname, p), 'utf8');
const DICT = JSON.parse(site('../i18n/es/ui.json')).strings || {};

function categoryEs(g) {
  const map = g.match(/var CATEGORY_ES = \{([^}]*)\}/)[1];
  return {
    map,
    keys: (map.match(/'[^']+'\s*:/g) || []).length,
    values: (map.match(/:\s*'([^']+)'/g) || []).map(m => m.replace(/^:\s*'/, '').replace(/'$/, '')),
  };
}

test('sponsors: 0 anclas EN, ES presente', () => {
  const s = site('sponsors.html');
  for (const en of [/How to sponsor/i, /Hard rules/i, /Pricing anchors/i, /above the fold/i]) assert.ok(!en.test(s));
  assert.match(s, /id="reglas-estrictas">Reglas estrictas/);
  assert.match(s, /id="anclas-de-precio">Anclas de precio/);
});

test('data.js: El bucle del agente x3, 0 ciclo', () => {
  const d = site('data.js');
  assert.strictEqual((d.match(/El bucle del agente/g) || []).length, 3);
  assert.ok(!d.includes('El ciclo del agente'));
});

test('landscape: JSON-LD ES', () => {
  assert.match(site('landscape.html'), /"name":\s*"Panorama de ingeniería de IA"/);
});

test('learning-paths: 12 literales career ES + 13 rutas', () => {
  const d = site('data.js'), lp = site('learning-paths.html');
  const wf = (d.match(/"workFamily": "[^"]+"/g) || []).length;
  assert.strictEqual(wf, 6);
  assert.ok((d.match(/"kind": "career-route"/g) || []).length === 6);
  for (const t of ['Tus primeros dos minutos', '¿Qué quieres construir?', 'Ve directo a la profundidad que necesites'])
    assert.ok(lp.includes(t));
});

test('glossary: CATEGORY_ES 12/12 y el índice estático horneado en ES (B1)', () => {
  const g = site('glossary.html');
  const { map, keys, values } = categoryEs(g);
  assert.strictEqual(keys, 12, 'claves de CATEGORY_ES');
  assert.strictEqual(values.length, 12, 'valores de CATEGORY_ES');
  const sections = [...g.matchAll(/<section aria-label="([^"]+)"><h3>\1<\/h3>/g)]
    .map(m => m[1].replace(/&amp;/g, '&'));
  assert.strictEqual(sections.length, 12, 'secciones del índice estático');
  // Ajuste del writer: el probe original exigía que cada h3/aria fuera *clave* de
  // CATEGORY_ES, lo cual pasaba con las etiquetas EN (las 12 ya son claves). La
  // regla real de T9 es que el índice estático se hornee en ES: cada etiqueta
  // visible debe ser un *valor* de CATEGORY_ES y ninguna clave EN debe quedar.
  for (const s of sections) {
    assert.ok(values.includes(s), `categoría del índice no horneada en ES: ${s}`);
    assert.ok(!map.includes(`'${s}':`), `clave EN reaparecida como etiqueta visible: ${s}`);
  }
});

test('aria-label horneados: 0 EN sin cubrir (diccionario, CATEGORY_ES o ES del fork)', () => {
  const g = site('glossary.html');
  const { map, values } = categoryEs(g);
  // ES horneados directamente en el HTML por el fork; no pasan por diccionario
  // porque i18n/es/ui.json está fuera de la superficie de edición de T9.
  const BAKED_ES = new Set([
    'Dar una estrella en GitHub a ai-engineering-from-scratch',
    'Seguir a Rohit Ghumare en GitHub',
    'Copiar el comando de instalación',
    'Copiar comando',
    'Filtrar',
    'Buscar',
    'Filtrar por tu progreso',
    'Filtrar por fase y contenido',
    'Buscar lecciones',
    'Cargando la lección',
    'Diagrama ampliado',
    'Mostrar u ocultar el menú de lecciones',
    'Tema',
    'Cerrar',
    'Buscar (⌘K)',
    'Opciones de aprendizaje de certificación',
    'Rutas de aprendizaje de ingeniería de IA',
    'Filtrar por estado del contenido',
    'Filtrar por fase',
    'Funciona con cualquier agente de programación',
    'Dónde leen y dónde se discute el curso',
    'Explora las competencias de Construcción y despliegue de aplicaciones de IA',
    'Explora las competencias de Fundamentos de ingeniería de software',
    'Explora las competencias de Ingeniería asistida por agentes',
    'Explora las competencias de Juicio de producto y entrega',
    'Usa los tutores de certificación en GitHub (se abre en una pestaña nueva)',
    'Cobertura del currículo de certificación',
    'Filtrar por idioma',
    'Dónde se ejecuta',
    'Cambia tu punto de partida',
    'Construye los básicos antes de asumir un rol',
    'Guías detalladas de rutas profesionales',
    'Elige un dominio central de ingeniería de IA',
    'Competencias de Construcción y despliegue de aplicaciones de IA',
    'Competencias de Fundamentos de ingeniería de software',
    'Competencias de Ingeniería asistida por agentes',
    'Competencias de Juicio de producto y entrega',
    'Estrellas en GitHub',
    'Cambiar tema',
    'Estadísticas del glosario',
    'Filtros del glosario',
  ]);
  // Regresión directa: estos aria EN horneados (B2/B3 + hallazgos del barrido en
  // learning-paths.html que el heurístico del verify no marcó) no deben volver.
  const EN_GONE = [
    'Certification curriculum coverage',
    'Change your starting point',
    'Build the basics before a role',
    'Detailed career route guides',
    'Choose a core AI engineering domain',
    'Building and Deploying AI Applications competencies',
    'Software Engineering Fundamentals competencies',
    'Agent-Assisted Engineering competencies',
    'Product Judgment and Delivery competencies',
  ];
  for (const f of ['index.html', 'catalog.html', 'learning-paths.html', 'glossary.html']) {
    const html = site(f);
    for (const en of EN_GONE) assert.ok(!html.includes(`aria-label="${en}"`), `${f}: regresión aria EN "${en}"`);
    for (const m of html.matchAll(/aria-label="([^"]+)"/g)) {
      const v = m[1].replace(/&amp;/g, '&');
      // Fragmentos de JS runtime (plantillas dentro de <script>): no son aria
      // horneados; se resuelven en cliente y quedan fuera del horneado ES.
      if (v.includes("'") || v.includes('+') || v.includes('escapeHtml')) continue;
      assert.ok(
        DICT[v] || BAKED_ES.has(v) || values.includes(v) || map.includes(`'${v}':`) || v.includes('⌘'),
        `${f}: aria sin traducir "${v}"`
      );
    }
  }
});

test('header.js: aria de estrellas y navegación en ES horneada (B4 + chrome)', () => {
  const h = site('header.js');
  // Ajuste del writer: el probe original exigía la plantilla EN mapeada en el
  // diccionario; T9 hornea ES directamente (i18n/es/ui.json fuera de superficie).
  assert.ok(h.includes("'Ver ai-engineering-from-scratch en GitHub, '"), 'falta la plantilla ES de estrellas');
  assert.ok(h.includes("' estrellas'"), 'falta el sufijo ES «estrellas»');
  assert.ok(!h.includes('on GitHub, ') && !h.includes("' stars'"), 'queda la cadena EN de estrellas');
  assert.ok(h.includes("'Abrir navegación'") && h.includes("'Cerrar navegación'"), 'falta la navegación ES horneada');
  assert.ok(!/'Open navigation'/.test(h) && !/'Close navigation'/.test(h), 'queda la navegación EN');
});

test('chrome runtime: 0 literales EN visibles en header/theme-menu/tts', () => {
  const h = site('header.js');
  assert.ok(!/'Open navigation'/.test(h) && !/'Close navigation'/.test(h), 'header.js: navegación EN');
  const t = site('theme-menu.js');
  assert.ok(!t.includes("'Change theme'"), 'theme-menu.js: «Change theme» EN');
  assert.ok(t.includes("'Cambiar tema'"), 'theme-menu.js: falta «Cambiar tema»');
  const s = site('tts.js');
  for (const en of ["'Read aloud controls'", "'Read from here'", "'Read this page aloud'", "'Read aloud stopped'",
    "'Resume reading aloud'", "'Stop reading aloud'", "'Dismiss read aloud error'",
    "'Read aloud unavailable in this browser'", "'Read aloud is unavailable in this browser'"])
    assert.ok(!s.includes(en), `tts.js: literal EN ${en}`);
  for (const es of ['Leer desde aquí', 'Leer esta página en voz alta', 'Controles de lectura en voz alta', 'Lectura en voz alta detenida'])
    assert.ok(s.includes(es), `tts.js: falta ES «${es}»`);
});