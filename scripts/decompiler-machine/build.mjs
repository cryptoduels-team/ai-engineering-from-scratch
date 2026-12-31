import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "../agent-machine/kit/iso-kit.mjs";
import * as ink from "../agent-machine/kit/ink.mjs";
import * as Gm from "./geometry.mjs";
import * as M from "./model.mjs";
import { CONCEPT, INFO, PART_ORDER, READY_HINT, SCENARIOS } from "./content.mjs";
import { FIXTURE } from "./fixture.mjs";
import * as Ck from "./clock.mjs";
import * as Pt from "./parts.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..");
const OUT = process.argv[2] || join(ROOT, "site", "inside-a-decompiler.html");
const ORIGIN = "https://aiengineeringfromscratch.com";
const SLUG = "inside-a-decompiler";

const exportsOf = (source) => [...source.matchAll(/^export (?:const|function|let) ([A-Za-z_$][\w$]*)/gm)].map((match) => match[1]);
function module(file, name, replace = []) {
  let source = readFileSync(join(HERE, file), "utf8");
  for (const [from, to] of replace) source = source.replace(from, to);
  return `const ${name} = (() => {\n${source.replace(/^export /gm, "")}\nreturn { ${exportsOf(source).join(", ")} };\n})();`;
}

const RIG = Gm.build();
const round = (value) => Math.round(value * 1000) / 1000;

const SOURCES = {
  "ledger-O2": "ledger.c · percent_change · clang -O2 · ledger-x86_64-O2.o",
  "ledger-O0": "ledger.c · percent_change · clang -O0 · ledger-x86_64-O0.o",
  trap: "sweep-trap.s · lookup · escrito a mano · sweep-trap.o",
};

const items = Gm.items.map((item) => ({ id: item.id, asm: item.asm, key: round(item.key) }));
const body = Gm.items.map((item) => `<g data-i="${item.id}" data-asm="${item.asm}">${item.svg}</g>`).join("");
const LABEL =
  "Un descompilador construido como una máquina sobre un banco de trabajo, dibujado en vista isométrica. Un carro recorre un riel recto pasando por nueve estaciones en orden: un reel de cinta con un medidor mágico para el encabezado del archivo, un mueble de secciones con un índice de símbolos, una mesa de decodificación con un cursor móvil para el desensamblado, un tablero de bloques con un contenedor de descartes para el CFG, una prensa de lift con una pila IR, un tablero de pines de tipos, un molde de estructuración con dos mordazas, una impresora de pseudocódigo y un registro de evidencia con cuatro bandejas.";
const FILTER = ink.wobbleFilter("dm-hand", 1.8);
const svg = k.figureSvg({ width: Gm.W, height: Gm.H, label: LABEL, body: `${FILTER}<g data-layer filter="url(#dm-hand)">${body}</g><g data-pills></g><g data-sfx></g>`, className: "dm-svg" }).replace("<svg ", "<svg data-dm-svg ");

const BREAK_NOTES = [
  "Se rompieron los símbolos: el nombre y el final de la función son desconocidos.",
  "Se rompió el decodificador: barrido lineal en -O0 decodifica el relleno.",
  "Se rompieron ambos: sin símbolos, el barrido corre hasta el final de .text.",
  "Datos en código: el barrido decodifica cuatro bytes de datos y pierde 0x14.",
  "Datos en código con descenso: el salto evita los datos, luego el lifter se detiene.",
];

function selfCheck() {
  const rows = [];
  const check = (what, shown, model) => rows.push({ what, ok: String(shown) === String(model), shown, model });
  for (const program of M.PROGRAMS)
    for (const symbols of [true, false])
      for (const sweep of M.SWEEPS)
        for (const opt of program === "trap" ? ["O2"] : M.OPTS) {
          const config = { program, symbols, sweep, opt };
          const tag = `${M.keyOf(config)} ${symbols ? "named" : "stripped"} ${sweep}`;
          const sim = M.simulate(config);
          const fx = FIXTURE[M.keyOf(config)];
          const header = sim.events.find((ev) => ev.type === "header");
          check(`${tag}: card magic`, "7f 45 4c 46", header.magic);
          check(`${tag}: card E_SHNUM`, fx.header.shnum, (header.trace.match(/(\d+) cabeceras de sección/) || [])[1]);
          check(`${tag}: drawers`, fx.sections.length, Pt.drawersSvg(fx.sections).match(/data-name=/g).length);
          const { run } = M.decodeOf(config);
          const decode = sim.events.find((ev) => ev.type === "decode");
          check(`${tag}: tiles`, run.insns.length, decode.insns.length);
          const graph = Pt.graphSvg(run).match(/(\d+) BLOQUES? · (\d+) ARISTAS?/);
          const cfg = sim.events.find((ev) => ev.type === "cfg");
          check(`${tag}: board blocks`, graph[1], cfg.live);
          check(`${tag}: board edges`, graph[2], run.edges.filter((edge) => run.blocks.some((b) => b.live && b.s === edge.f) && run.blocks.some((b) => b.live && b.s === edge.t)).length);
          const slots = Pt.slotList(fx.lift).length;
          check(`${tag}: slots`, slots, fx.lift.error ? 0 : fx.lift.params.length + fx.lift.locals.length + 1);
          const trays = M.tallyOf(sim.events[sim.events.length - 1].ledger);
          check(`${tag}: trays`, Object.values(trays).reduce((a, b) => a + b, 0), sim.ledger.length);
          for (const ev of sim.events) {
            const real = Ck.realOf(config, ev.type);
            if (["ledger", "exit"].includes(ev.type)) check(`${tag}: ${ev.type} has no real time`, real, null);
            else check(`${tag}: ${ev.type} real time`, real && real.seconds > 0, true);
          }
        }
  const bad = rows.filter((row) => !row.ok);
  bad.forEach((row) => console.error("self-check mismatch:", row.what, "shown", row.shown, "model", row.model));
  return { checked: rows.length, bad: bad.length };
}
const SELF = selfCheck();
console.log(`self-check: ${SELF.checked} machine numbers read from the model, ${SELF.bad} disagree`);
if (SELF.bad) process.exit(1);

const DATA = {
  LABELS: Gm.LABELS,
  EXPLODE: Gm.EXPLODE,
  ASSEMBLIES: Gm.ASSEMBLIES,
  SOURCES,
  BREAK_NOTES,
  items,
};

const script = [
  module("../agent-machine/kit/iso-kit.mjs", "K"),
  module("../agent-machine/kit/ink.mjs", "Ink", [['import { iso, segment, slabOf, solidSvg } from "./iso-kit.mjs";', "const { iso, segment, slabOf, solidSvg } = K;"]]),
  module("parts.mjs", "Pt", [['import * as k from "../agent-machine/kit/iso-kit.mjs";', "const k = K;"], ['import * as ink from "../agent-machine/kit/ink.mjs";', "const ink = Ink;"]]),
  module("content.mjs", "C"),
  module("fixture.mjs", "F"),
  module("model.mjs", "M", [['import { FIXTURE } from "./fixture.mjs";', "const { FIXTURE } = F;"]]),
  module("timing.mjs", "Tm"),
  module("clock.mjs", "Ck", [['import { TIMING } from "./timing.mjs";', "const { TIMING } = Tm;"], ['import { keyOf } from "./model.mjs";', "const { keyOf } = M;"]]),
  `const D = ${JSON.stringify(DATA)};`,
  readFileSync(join(HERE, "live.js"), "utf8"),
].join("\n");
const wrapped = `(() => {\n${script}\n})();`;

const escape = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const TITLE = "Dentro de un descompilador";
const HOOK = "Un descompilador convierte bytes en código que puedes leer. Rompe la máquina para ver qué partes son hechos y qué partes son conjeturas.";
const SUB = "Quita los símbolos. Cambia el decodificador. Mira el registro.";
const DESCRIPTION = "Una máquina interactiva que descompila una función pequeña etapa por etapa: encabezado, secciones, desensamblado, flujo de control, lift, tipos, estructuración y pseudocódigo, con un registro de evidencia de lo que se observó y lo que se infirió.";

const parts = PART_ORDER.map((asm, i) => `<button type="button" class="dm-part" data-dm-part="${asm}" aria-pressed="false"><span class="dm-part-n">${String(i + 1).padStart(2, "0")}</span><strong>${escape(CONCEPT[asm])}</strong><span class="dm-part-s">${escape(INFO[asm].name)}</span></button>`).join("");
const flags = (text) => escape(text).replace(/(-O\d)/g, '<span class="dm-nobr">$1</span>');
const scenarios = SCENARIOS.map((item) => `<button type="button" class="dm-scenario" data-dm-scenario='${escape(JSON.stringify(item.config))}'><strong>${flags(item.label)}</strong><span>${flags(item.note)}</span></button>`).join("");

const plate = k.plateHtml({
  fig: "FIG_DEC · simulación interactiva",
  title: "Banco de trabajo del descompilador",
  hint: "Clic en una parte · Espacio ejecuta · → avanza pasos",
  readout: "listo",
  body: `<div class="dm-stage" data-dm-stage tabindex="0" role="group" aria-label="Máquina descompiladora. Espacio o Enter ejecuta o pausa. La flecha derecha avanza un paso. E desarma la máquina. B rompe una etapa. R la repara. Haz clic en una parte para inspeccionarla.">${svg}<span class="dm-badge" data-dm-badge hidden></span><div class="dm-cut" data-dm-cut hidden><p class="dm-cut-t" data-dm-cut-title>Dentro</p><div class="dm-cut-row"><code data-dm-cut-cause></code><span class="dm-cut-arrow" aria-hidden="true">→</span><code data-dm-cut-result></code></div></div></div>`,
});

const html = `<!DOCTYPE html>
<html lang="es" data-theme="light">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${TITLE} - AI Engineering from Scratch</title>
  <link rel="icon" href="/favicon.ico" sizes="48x48">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <meta name="description" content="${escape(DESCRIPTION)}">
  <link rel="canonical" href="${ORIGIN}/${SLUG}.html">
  <meta property="og:title" content="${TITLE} · AI Engineering from Scratch">
  <meta property="og:description" content="${escape(HOOK)}">
  <meta property="og:image" content="${ORIGIN}/og/page/${SLUG}.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${TITLE} - AI Engineering from Scratch">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="${ORIGIN}/og/page/${SLUG}.png">
  <meta name="twitter:image:alt" content="${TITLE} - AI Engineering from Scratch">
  <meta property="og:url" content="${ORIGIN}/${SLUG}.html">
  <meta property="og:type" content="website">
  <meta name="twitter:title" content="${TITLE} · AI Engineering from Scratch">
  <meta name="twitter:description" content="${escape(HOOK)}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=VT323&family=Source+Serif+4:ital,opsz,wght@0,8..60,400..700;1,8..60,400..700&family=JetBrains+Mono:wght@400;500;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="style.css?v=20261015a">
  <script>
    (function () {
      var root = document.documentElement;
      var stored = '';
      try { stored = localStorage.getItem('theme') || ''; } catch (_) {}
      var asked = /[?&]theme=(light|dark)\\b/.exec(location.search);
      root.setAttribute('data-theme', asked ? asked[1] : stored || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
      var poster = /[?&]poster(?:=([a-z0-9]))?\\b/.exec(location.search); if (poster) root.setAttribute('data-poster', poster[1] || '1');
    })();
  </script>
  <style>${k.ISO_CSS}${ink.INK_CSS}${readFileSync(join(HERE, "page.css"), "utf8")}</style>
</head>
<body>
  <a href="#main" class="skip-link">Saltar al contenido</a>
  <header class="site-header">
    <div class="header-inner">
      <a href="index.html" class="logo"><span class="logo-icon" aria-hidden="true"></span> AI / FROM SCRATCH</a>
      <nav class="header-nav">
        <a href="index.html#contents">Contenido</a>
        <a href="catalog.html">Catálogo</a>
        <a href="roadmap.html">Hoja de ruta</a>
        <a href="glossary.html">Glosario</a>
        <a href="about.html">Acerca de</a>
        <a href="https://github.com/rohitg00/ai-engineering-from-scratch" target="_blank" rel="noopener" class="header-github">GitHub <span class="star-count" data-loading="true" aria-label="estrellas de GitHub">…</span></a>
      </nav>
      <button class="theme-toggle" id="themeToggle" aria-label="Cambiar tema" type="button"><span class="theme-icon" id="themeIcon">N</span></button>
    </div>
  </header>

  <main id="main" class="dm">
    <div class="dm-screen">
    <section class="dm-hero">
      <p class="dm-eyebrow">FIG_DEC · Una simulación interactiva</p>
      <div class="dm-hero-row">
        <h1>${TITLE}</h1>
        <p class="dm-hook">${escape(HOOK)} <span class="dm-sub">${escape(SUB)}</span></p>
      </div>
    </section>

    <section class="dm-app" aria-label="La máquina">
      <div class="dm-toolbar">
        <div class="dm-group" role="group" aria-labelledby="dm-g-run">
          <span class="dm-group-k" id="dm-g-run">Ejecución</span>
          <button type="button" class="dm-btn dm-btn--primary" data-dm-run aria-pressed="false">Ejecutar</button>
          <button type="button" class="dm-btn" data-dm-step>Paso</button>
          <button type="button" class="dm-btn dm-btn--break" data-dm-break>Romper</button>
          <button type="button" class="dm-btn" data-dm-repair>Reparar</button>
          <button type="button" class="dm-btn" data-dm-explode aria-pressed="false">Desarmar</button>
          <button type="button" class="dm-btn" data-dm-reset>Reiniciar</button>
          <div class="dm-speed" role="group" aria-label="Velocidad de animación">
            <button type="button" data-dm-speed="0.5" aria-pressed="false">½×</button>
            <button type="button" data-dm-speed="1" aria-pressed="true">1×</button>
            <button type="button" data-dm-speed="2" aria-pressed="false">2×</button>
            <button type="button" data-dm-speed="4" aria-pressed="false">4×</button>
          </div>
        </div>
        <div class="dm-group" role="group" aria-labelledby="dm-g-setup">
          <span class="dm-group-k" id="dm-g-setup">Configuración</span>
          <label class="dm-select"><span>Programa</span>
            <select id="dm-program">
              <option value="ledger">percent_change</option>
              <option value="trap">Datos en código</option>
            </select>
          </label>
          <label class="dm-switch"><input type="checkbox" id="dm-symbols" checked><span>Símbolos</span></label>
          <label class="dm-select"><span>Decodificador</span>
            <select id="dm-sweep">
              <option value="descent">Descenso recursivo</option>
              <option value="linear">Barrido lineal</option>
            </select>
          </label>
          <label class="dm-select"><span>Compilación</span>
            <select id="dm-opt">
              <option value="O2">-O2</option>
              <option value="O0">-O0</option>
            </select>
          </label>
        </div>
        <div class="dm-group" role="group" aria-labelledby="dm-g-look">
          <span class="dm-group-k" id="dm-g-look">Vista</span>
          <label class="dm-range">Tremor <input type="range" id="dm-wobble" min="0" max="6" step="0.1" value="1.8"></label>
          <span class="dm-swatches" role="group" aria-label="Color del cuerpo">${[["mint", "menta"], ["cobalt", "cobalto"], ["mustard", "mostaza"], ["tomato", "tomate"], ["blush", "rubor"]].map(([name, label]) => `<button type="button" class="dm-sw" data-dm-pal="${name}" aria-label="${label}" aria-pressed="${name === "mint"}"></button>`).join("")}</span>
          <label class="dm-switch"><input type="checkbox" id="dm-labels" checked><span>Etiquetas</span></label>
        </div>
        <p class="dm-sr" data-dm-live aria-live="polite"></p>
      </div>

      <div class="dm-center">
        <div class="dm-work">
          <nav class="dm-steps" aria-label="Pasos">
            <div class="dm-mode" role="group" aria-label="Modo de la corrida"><button type="button" data-dm-mode="manual" aria-pressed="true">Manual</button><button type="button" data-dm-mode="auto" aria-pressed="false">Auto</button></div>
            <ol class="dm-steplist" data-dm-steplist></ol>
            <a href="#" class="dm-restart" data-dm-restart>Empezar de nuevo</a>
          </nav>
          <div class="dm-figure-col">
            <p class="dm-hint" data-dm-hint aria-live="polite">${escape(READY_HINT)}</p>
            <div class="dm-figure iso iso-ink">${plate}</div>
          </div>
        </div>
        <p class="dm-flash" data-dm-flash aria-live="polite"></p>
        <div class="dm-readouts" aria-label="Lecturas en vivo">
          <div class="dm-readout dm-readout--wide"><span>Fase</span><strong data-dm-stage-name>Listo</strong></div>
          <div class="dm-readout"><span>Instrucciones</span><strong data-dm-decoded>0</strong></div>
          <div class="dm-readout"><span>Bloques</span><strong data-dm-blocks>0</strong></div>
          <div class="dm-readout"><span>Nombres y tipos</span><strong data-dm-names>ninguno aún</strong></div>
          <div class="dm-readout"><span>Desconocidos</span><strong data-dm-unknowns>0</strong></div>
          <div class="dm-readout"><span>Evidencia</span><strong data-dm-evidence>0 observados</strong></div>
          <div class="dm-readout"><span>Pasos</span><strong data-dm-steps>0</strong></div>
        </div>
        <p class="dm-idea"><strong>La gran idea</strong>Un descompilador solo lee bytes. Cada estación después de los bytes añade una afirmación, y el registro separa lo que los bytes mostraron de lo que la máquina supuso.</p>
      </div>

      <aside class="dm-right" aria-label="Detalles de la corrida">
        <div class="dm-tabs" role="tablist" aria-label="Detalles">
          <button type="button" role="tab" id="dm-tab-run" aria-controls="dm-panel-run" aria-selected="true" data-dm-tab="run">Corrida</button>
          <button type="button" role="tab" id="dm-tab-try" aria-controls="dm-panel-try" aria-selected="false" tabindex="-1" data-dm-tab="try">Prueba</button>
          <button type="button" role="tab" id="dm-tab-ledger" aria-controls="dm-panel-ledger" aria-selected="false" tabindex="-1" data-dm-tab="ledger">Registro</button>
          <button type="button" role="tab" id="dm-tab-inspect" aria-controls="dm-panel-inspect" aria-selected="false" tabindex="-1" data-dm-tab="inspect">Inspección</button>
          <button type="button" role="tab" id="dm-tab-trace" aria-controls="dm-panel-trace" aria-selected="false" tabindex="-1" data-dm-tab="trace">Traza</button>
        </div>
        <div class="dm-panel" id="dm-panel-run" role="tabpanel" aria-labelledby="dm-tab-run" data-dm-panel="run">
          <p class="dm-label">Entrada</p>
          <p class="dm-source" data-dm-source></p>
          <p class="dm-bytes" data-dm-bytes></p>
          <p class="dm-label">Instrucciones</p>
          <ol class="dm-listing" data-dm-listing></ol>
          <p class="dm-label">Salida <span class="dm-status" data-dm-status data-status="idle">esperando</span></p>
          <pre class="dm-output" data-dm-output>Aún no hay pseudocódigo.</pre>
          <p class="dm-honest">Esto es una simulación. La página no ejecuta un descompilador en tu navegador. Cada byte, instrucción, bloque, línea IR y línea de pseudocódigo de esta página se capturó con las propias herramientas de las lecciones del curso sobre los objetos fixture. El movimiento va ralentizado para que puedas verlo. La insignia de velocidad compara cada paso con el tiempo real del código Python de la lección para ese paso, ${escape(Ck.SOURCE.method)} en una máquina (${escape(Ck.SOURCE.machine)}); una insignia con ≈ comparte una medición con los pasos vecinos. La ventana de 16 bytes en el chip decodificador es un ancho de fetch x86 común que esta página usa para agrupar los bytes; no viene del fixture. Autoverificación en el build: ${SELF.checked} números de la máquina leídos del modelo, ${SELF.bad} no coinciden.</p>
          <div class="dm-share">
            <button type="button" class="dm-btn" data-dm-share>Copiar enlace a esta configuración</button>
          </div>
          <a class="dm-btn dm-poster" href="anatomy/${SLUG}-poster.png" download>Descargar póster</a>
        </div>
        <div class="dm-panel" id="dm-panel-try" role="tabpanel" aria-labelledby="dm-tab-try" data-dm-panel="try" hidden>
          <p class="dm-muted">Inténtalo: rompe la máquina. Cada opción ajusta los interruptores y descompila los mismos bytes de nuevo.</p>
          <div class="dm-scenarios">${scenarios}</div>
        </div>
        <div class="dm-panel" id="dm-panel-ledger" role="tabpanel" aria-labelledby="dm-tab-ledger" data-dm-panel="ledger" hidden>
          <p class="dm-muted">Cada estación archiva lo que encuentra. Observado: leído de los bytes. Derivado: calculado a partir de hechos observados. Inferido: una afirmación que ninguna observación sostiene todavía. Desconocido: un vacío que la máquina no pudo cerrar.</p>
          <ol class="dm-ledger" data-dm-ledger></ol>
        </div>
        <div class="dm-panel" id="dm-panel-inspect" role="tabpanel" aria-labelledby="dm-tab-inspect" data-dm-panel="inspect" hidden>
          <div class="dm-parts">${parts}</div>
          <div class="dm-inspect" data-dm-inspect aria-live="polite"><p class="dm-muted">Selecciona una parte de la máquina, o elige una de la lista, para ver qué etapa de un descompilador hace.</p></div>
        </div>
        <div class="dm-panel" id="dm-panel-trace" role="tabpanel" aria-labelledby="dm-tab-trace" data-dm-panel="trace" hidden>
          <p class="dm-muted">Una línea por cada paso de la corrida.</p>
          <ol class="dm-trace" data-dm-trace></ol>
        </div>
      </aside>
    </section>
    </div>

    <section class="dm-why container">
      <h2>Lo que muestra la máquina</h2>
      <div class="dm-why-grid">
        <p><strong>Cada etapa alimenta a la siguiente.</strong> El encabezado da las secciones, las secciones dan los bytes, el decodificador da las instrucciones y el grafo da la forma. Un error en una estación viaja en el carro hasta todas las estaciones posteriores.</p>
        <p><strong>Los bytes no dicen cuáles son código.</strong> El descenso recursivo sigue los saltos. El barrido lineal decodifica cada byte. En el programa de datos en código, el barrido lee cuatro bytes de datos como instrucciones y pierde la instrucción real en 0x14.</p>
        <p><strong>Los símbolos llevan nombres, no significado.</strong> Quita los símbolos y la lógica de la función se mantiene, pero el nombre, el tamaño y el final se vuelven desconocidos. Los nombres de los parámetros nunca estuvieron en el archivo.</p>
        <p><strong>El pseudocódigo es una afirmación.</strong> El registro separa lo que los bytes mostraron de lo que la máquina inferió. La lección 36 prueba que un candidato es igual ejecutándolo y reconstruyéndolo.</p>
      </div>
      <div class="dm-cta">
        <p>Construye cada estación desde cero.</p>
        <a class="dm-btn dm-btn--primary" href="/lesson?path=phases%2F13-tools-and-protocols%2F32-program-anatomy-elf-from-scratch">Empieza con el lector ELF</a>
        <a class="dm-btn" href="manual-reverse-engineering-101.html">Lee el manual de RE 101</a>
      </div>
    </section>
  </main>

  <footer class="site-footer">
    <div class="container footer-inner">
      <p>© 2026 · código abierto · gratis para siempre</p>
      <div class="footer-links">
        <a href="https://github.com/rohitg00/ai-engineering-from-scratch" target="_blank" rel="noopener">GitHub</a>
        <a href="about.html">Acerca de</a>
        <a href="catalog.html">Catálogo</a>
        <a href="glossary.html">Glosario</a>
        <a href="https://github.com/rohitg00/ai-engineering-from-scratch/issues/new/choose" target="_blank" rel="noopener">Reportar</a>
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
    })();
  </script>
  <script src="header.js?v=20261207d" defer></script>
  <script>${wrapped.replace(/<\/(script)/gi, "<\\/$1")}</script>
</body>
</html>
`;

writeFileSync(OUT, html);
console.log("wrote", OUT, (html.length / 1024).toFixed(0) + " KB", Gm.items.length + " items");
