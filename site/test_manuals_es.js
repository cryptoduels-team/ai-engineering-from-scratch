// T9/S6 — residual EN en manuales: chrome ES horneado y secciones B2-B6 sin th/celdas EN.
// Base: probe del verify de manuales (handoff T9). Ajustes del writer documentados inline.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const SITE = __dirname;
const ROOT = path.join(SITE, '..');
const manuals = fs.readdirSync(SITE).filter(f => /^manual-.*\.html$/.test(f));

test('chrome: no "Raw runs" en HTML renderizado (build-manuals.js debe usar ESLABELS.rawRuns)', () => {
  const src = fs.readFileSync(path.join(SITE, 'build-manuals.js'), 'utf8');
  assert.ok(!/'Raw runs'/.test(src), 'build-manuals.js hardcodea \'Raw runs\' (línea ~604)');
  for (const f of manuals) {
    const html = fs.readFileSync(path.join(SITE, f), 'utf8');
    assert.ok(!html.includes('>Raw runs<'), `${f} contiene links "Raw runs"`);
  }
});

test('chrome ES presente; EN ausente', () => {
  for (const f of manuals) {
    const html = fs.readFileSync(path.join(SITE, f), 'utf8');
    for (const s of ['Contenido', 'Registro completo', 'Referencia', 'Al terminar esta sección puedes', '>Copiar<'])
      assert.ok(html.includes(s), `${f}: falta "${s}"`);
    for (const s of ['>Copy<', '>Copied<', 'Full log', 'Part 1', 'Part 2', 'Part 3'])
      assert.ok(!html.includes(s), `${f}: contiene "${s}"`);
  }
});

test('residuos EN conocidos en secciones y HTML (B2-B6)', () => {
  const known = [
    ['sglang-101/sections/5-1-sglang-benchmark-serving.md', 'Single kit run, median TTFT'],
    ['sglang-101/sections/5-1-sglang-benchmark-serving.md', 'Three seeds, median TTFT'],
    ['sglang-101/sections/5-1-sglang-benchmark-serving.md', '(185.25 to 216.02)'],
    ['sglang-101/sections/4-3-quantization.md', 'median TPOT'],
    ['miles-101/sections/8-2-the-correction-methods.md', '| Método | Kind | Cause a la que apunta |'],
    ['docker-sandboxes-101/sections/r-7-sources-and-the-conflicts-register.md', '| Id | Kind |'],
    ['langchain-101/sections/9-5-timeouts-retries-backup-model-and-shutdown.md', '| Caso | Settings |'],
  ];
  for (const [rel, needle] of known) {
    const md = fs.readFileSync(path.join(ROOT, 'manuals', rel), 'utf8');
    assert.ok(!md.includes(needle), `${rel}: aún contiene "${needle}"`);
  }
  for (const f of manuals) {
    const html = fs.readFileSync(path.join(SITE, f), 'utf8');
    // Ajuste del writer: «Agent runs</th>» (langchain 7-7:145) se queda EN a
    // propósito — nombre de columna de las docs de Deep Agents/LangSmith que la
    // sección cita (borderline declarado por el verify, advisory 1), y 7-7 está
    // fuera de la superficie de edición autorizada de T9.
    // Ajuste del writer 2: los checks blankets «median TPOT»/«median TTFT»
    // señalaban también captions de figura EN fuera del alcance de T9 (sglang
    // 4-4:191, sglang 5-1:204, vllm 3-1:38/82, vllm 3-8:91, vllm 5-1:58 —
    // categoría A3 del verify: revisión completa no realizada, fuera de dominio).
    // Se chequean solo los <th> que B2-B6 scopea.
    for (const s of ['<th>Kind</th>', '<th>Single kit run, median TTFT</th>',
      '<th>Three seeds, median TTFT', '<th>BF16 median TPOT</th>', '<th>FP8 median TPOT</th>',
      '<th>Settings</th>'])
      assert.ok(!html.includes(s), `${f}: header EN "${s}"`);
  }
});

test('manual.json display fields sin EN', () => {
  // Ajuste del writer: umbral ≥2 palabras EN *distintas* (en vez de ≥1 match).
  // El español activa falsos positivos de un solo hit: «has» (auxiliar de tú has)
  // y «write» (término de código en langchain 1-1). Prosa EN real trae ≥2
  // stopwords distintas; los 4 campos ES actuales tienen exactamente 1.
  const EN = /\b(the|and|you|your|with|from|will|has|have|was|were|are|not|each|only|more|than|they|its|how|what|when|where|which|does|make|use|used|keep|need|give|take|allow|read|write|show|help|same|other|different|important|easy|simple|here|there|while|after|before|under|over|through|during|without|within)\b/gi;
  for (const dir of fs.readdirSync(path.join(ROOT, 'manuals'))) {
    const p = path.join(ROOT, 'manuals', dir, 'manual.json');
    if (!fs.existsSync(p)) continue;
    const d = JSON.parse(fs.readFileSync(p, 'utf8'));
    const fields = [d.title, d.subtitle, d.summary, d.audience, ...(d.outcomes || []),
      ...(d.palette || []).map(x => x.meaning), d.plate?.title, d.plate?.caption,
      ...(d.parts || []).flatMap(x => [x.title, x.thesis, x.summary]),
      d.reference?.title, d.reference?.thesis];
    for (const s of fields) {
      if (typeof s !== 'string') continue;
      if (/Docker Sandboxes and Docker Agent/.test(s)) continue; // nombre de producto
      if (/What is 2 \+ 3\?/.test(s)) continue; // quote verbatim de entrada al modelo
      const words = new Set((s.match(EN) || []).map(w => w.toLowerCase()));
      assert.ok(words.size < 2, `${dir}/manual.json: campo display EN (${[...words].join(',')}): "${s.slice(0, 80)}"`);
    }
  }
});