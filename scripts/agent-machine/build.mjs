import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as k from "./kit/iso-kit.mjs";
import * as Gm from "./geometry.mjs";
import { CONCEPT, INFO, PART_ORDER, SCENARIOS, TOUR } from "./content.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..");
const STUDIO = process.argv.includes("--studio");
const OUT = STUDIO ? process.argv[process.argv.indexOf("--studio") + 1] : join(ROOT, "site", "inside-an-ai-agent.html");
if (STUDIO && !OUT) throw new Error("usage: node build.mjs --studio <output.html>");
const ORIGIN = "https://aiengineeringfromscratch.com";

const exportsOf = (source) => [...source.matchAll(/^export (?:const|function|let) ([A-Za-z_$][\w$]*)/gm)].map((match) => match[1]);
function module(file, name) {
  const source = readFileSync(join(HERE, file), "utf8");
  const names = exportsOf(source);
  return `const ${name} = (() => {\n${source.replace(/^export /gm, "")}\nreturn { ${names.join(", ")} };\n})();`;
}

const RIG = Gm.build();
const round = (value) => Math.round(value * 1000) / 1000;
const track = [];
for (let s = 0; s <= Math.ceil(Gm.LOOP); s++) track.push(Gm.trackPoint(s).map((v) => Math.round(v * 100) / 100));

const items = Gm.items.map((item) => ({ id: item.id, asm: item.asm, key: round(item.key) }));
const body = Gm.items.map((item) => `<g data-i="${item.id}" data-asm="${item.asm}">${item.svg}</g>`).join("");
const LABEL =
  "Una máquina que procesa tarjetas sobre un banco, dibujada en vista isométrica. Una tarjeta de petición viaja en un carro alrededor de un riel en bucle pasando por una tolva de entrada, un tambor de memoria, un mueble de archivos con un cabezal de selección, una carcasa sellada del modelo, una bahía de herramientas con un medidor de esquema, un perno de permiso y una calculadora, un medidor del verificador, una rampa de salida y una impresora de trazas. Un controlador del runtime en el centro del bucle cuenta pasos, turnos y tiempo simulado.";
const svg = k.figureSvg({ width: Gm.W, height: Gm.H, label: LABEL, body: `<g data-layer>${body}</g>`, className: "am-svg" }).replace("<svg ", "<svg data-am-svg ");

const DATA = {
  P: Gm.P,
  V: Gm.V.map(round),
  LOOP: round(Gm.LOOP),
  track,
  STOPS: Object.fromEntries(Object.entries(Gm.STOPS).map(([name, s]) => [name, round(s)])),
  RIG: JSON.parse(JSON.stringify(RIG, (key, value) => (typeof value === "number" ? round(value) : value))),
  slots: Array.from({ length: Gm.RACK.slots }, (_, i) => Gm.slotOf(i)),
  TRAY: Gm.TRAY,
  TRACK: Gm.TRACK,
  RACK: Gm.RACK,
  GRIP_HOME: RIG.gripHome,
  GANTRY_Z: RIG.gantryZ,
  EXPLODE: Gm.EXPLODE,
  ASSEMBLIES: Gm.ASSEMBLIES,
  items,
  INFO,
  CONCEPT,
  W: Gm.W,
  H: Gm.H,
  CSS: k.ISO_CSS + readFileSync(join(HERE, "page.css"), "utf8").split("\n").filter((line) => line.startsWith(".am-svg [data-hot]")).join(""),
  TOUR,
};
DATA.STOPS.verifier = round(Gm.STOPS.verifier);

const script = [
  module("kit/iso-kit.mjs", "K"),
  module("model.mjs", "M"),
  `const D = ${JSON.stringify(DATA)};`,
  readFileSync(join(HERE, "live.js"), "utf8"),
  ...(STUDIO ? [readFileSync(join(HERE, "export.js"), "utf8")] : []),
].join("\n");
const wrapped = `(() => {\n${script}\n})();`;

const escape = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const TITLE = "Dentro de un agente de IA";
const HOOK = "Un agente de IA es más que una llamada a un LLM. Rompe la máquina para ver por qué.";
const SUB = "Ejecuta una petición. Quita un componente. Mira qué falla.";
const DESCRIPTION = "Una máquina interactiva que muestra cómo un agente de IA convierte una petición en una respuesta fundamentada, con herramientas y verificada. Desactiva la recuperación, las herramientas o el verificador y mira cómo falla la misma petición.";

const kitCss = k.ISO_CSS;
const STUDIO_PANEL = `          <p class="am-label am-label--gap">Descargar</p>
          <div class="am-export">
            <button type="button" class="am-btn" data-am-export="gif">GIF de esta corrida</button>
            <button type="button" class="am-btn" data-am-export="video">Vídeo de esta corrida</button>
            <button type="button" class="am-btn" data-am-export="tour">Vídeo del recorrido</button>
            <button type="button" class="am-btn" data-am-export="png">PNG de este fotograma</button>
            <a class="am-btn" href="anatomy/inside-an-ai-agent-poster.png" download>Póster</a>
          </div>
          <p class="am-export-status" data-am-export-status aria-live="polite">Las exportaciones se hacen en tu navegador con la misma simulación. El vídeo y el GIF usan los interruptores configurados arriba.</p>
          <button type="button" class="am-btn" data-am-export-cancel hidden>Cancelar exportación</button>`;
const css = readFileSync(join(HERE, "page.css"), "utf8");

const parts = PART_ORDER.map((asm, i) => `<button type="button" class="am-part" data-am-part="${asm}" aria-pressed="false"><span class="am-part-n">${String(i + 1).padStart(2, "0")}</span><strong>${escape(CONCEPT[asm])}</strong><span class="am-part-s">${escape(INFO[asm].name)}</span></button>`).join("");
const scenarios = SCENARIOS.map((item) => `<button type="button" class="am-scenario" data-am-scenario='${escape(JSON.stringify(item.config))}'><strong>${escape(item.label)}</strong><span>${escape(item.note)}</span></button>`).join("");

const plate = k.plateHtml({
  fig: "FIG_AGT · simulación interactiva",
  title: "Banco de petición",
  hint: "Clic en una parte · Espacio ejecuta · → avanza pasos",
  readout: "listo",
  body: `<div class="am-stage" data-am-stage tabindex="0" role="group" aria-label="Máquina del agente. Espacio o Enter ejecuta o pausa. La flecha derecha avanza un paso. E desarma la máquina. B rompe una dependencia. R la repara. Haz clic en una parte para inspeccionarla.">${svg}</div>`,
});

const html = `<!DOCTYPE html>
<html lang="es" data-theme="light">
<head>
  <meta charset="UTF-8">${STUDIO ? `\n  <base href="${pathToFileURL(join(ROOT, "site")).href}/">\n  <meta name="robots" content="noindex">` : ""}
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${TITLE} - AI Engineering from Scratch</title>
  <link rel="icon" href="/favicon.ico" sizes="48x48">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <meta name="description" content="${escape(DESCRIPTION)}">
  <link rel="canonical" href="${ORIGIN}/inside-an-ai-agent.html">
  <meta property="og:title" content="${TITLE} · AI Engineering from Scratch">
  <meta property="og:description" content="${escape(HOOK)}">
  <meta property="og:image" content="${ORIGIN}/og/page/inside-an-ai-agent.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${TITLE} - AI Engineering from Scratch">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="${ORIGIN}/og/page/inside-an-ai-agent.png">
  <meta name="twitter:image:alt" content="${TITLE} - AI Engineering from Scratch">
  <meta property="og:url" content="${ORIGIN}/inside-an-ai-agent.html">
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
      root.setAttribute('data-theme', stored || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
      var poster = /[?&]poster(?:=([a-z0-9]))?\\b/.exec(location.search); if (poster) root.setAttribute('data-poster', poster[1] || '1');
    })();
  </script>
  <style>${kitCss}${css}</style>
</head>
<body data-am-depth="intro">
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

  <main id="main" class="am">
    <div class="am-screen">
    <section class="am-hero">
      <p class="am-eyebrow">FIG_AGT · Una simulación interactiva</p>
      <div class="am-hero-row">
        <h1>${TITLE}</h1>
        <p class="am-hook">${escape(HOOK)} <span class="am-sub">${escape(SUB)}</span></p>
      </div>
    </section>

    <section class="am-app" aria-label="La máquina">
      <div class="am-toolbar" role="group" aria-label="Controles de la máquina">
        <div class="am-buttons">
          <button type="button" class="am-btn am-btn--primary" data-am-run aria-pressed="false">Ejecutar</button>
          <button type="button" class="am-btn" data-am-step>Paso</button>
          <button type="button" class="am-btn am-btn--break" data-am-break>Romper</button>
          <button type="button" class="am-btn" data-am-repair>Reparar</button>
          <button type="button" class="am-btn" data-am-explode aria-pressed="false">Desarmar</button>
          <button type="button" class="am-btn" data-am-reset>Reiniciar</button>
        </div>
        <div class="am-switches">
          <label class="am-switch"><input type="checkbox" id="am-retrieval" checked><span>Recuperación</span></label>
          <label class="am-switch"><input type="checkbox" id="am-tools" checked><span>Acceso a herramientas</span></label>
          <label class="am-switch"><input type="checkbox" id="am-verify" checked><span>Verificación</span></label>
          <label class="am-select"><span>Fallo de herramienta</span>
            <select id="am-fault">
              <option value="none">Ninguno</option>
              <option value="timeout-once">Expira una vez</option>
              <option value="timeout-always">Expira siempre</option>
              <option value="malformed">Llamada malformada</option>
            </select>
          </label>
          <div class="am-speed" role="group" aria-label="Velocidad de animación">
            <span>Velocidad</span>
            <button type="button" data-am-speed="0.5" aria-pressed="false">½×</button>
            <button type="button" data-am-speed="1" aria-pressed="true">1×</button>
            <button type="button" data-am-speed="2" aria-pressed="false">2×</button>
            <button type="button" data-am-speed="4" aria-pressed="false">4×</button>
          </div>
        </div>
        <p class="am-sr" data-am-live aria-live="polite"></p>
      </div>

      <aside class="am-left" aria-label="Escenarios">
        <h2>Prueba a romperla</h2>
        <p class="am-muted">Cada opción ajusta los interruptores y repite la misma petición.</p>
        <div class="am-scenarios">${scenarios}</div>
        <div class="am-tourbox">
          <button type="button" class="am-btn am-btn--primary" data-am-tour-start>Haz el recorrido de 60 segundos</button>
          <div class="am-tour" data-am-tour hidden>
            <p class="am-label" data-am-tour-n></p>
            <h3 data-am-tour-title></h3>
            <p data-am-tour-text></p>
            <div class="am-tour-nav"><button type="button" class="am-btn" data-am-tour-prev>Atrás</button><button type="button" class="am-btn am-btn--primary" data-am-tour-next>Siguiente</button></div>
          </div>
        </div>
      </aside>

      <div class="am-center">
        <div class="am-figure iso">${plate}</div>
        <p class="am-flash" data-am-flash aria-live="polite"></p>
        <div class="am-readouts" aria-label="Lecturas en vivo">
          <div class="am-readout am-readout--wide"><span>Fase</span><strong data-am-stage-name>Listo</strong></div>
          <div class="am-readout"><span>Evidencia</span><strong data-am-evidence>ninguna</strong></div>
          <div class="am-readout"><span>Llamadas a herramientas</span><strong data-am-calls>0 llamadas</strong></div>
          <div class="am-readout"><span>Verificación</span><strong data-am-verdict>aún no se ejecuta</strong></div>
          <div class="am-readout"><span>Pasos</span><strong data-am-steps>0</strong></div>
          <div class="am-readout"><span>Tiempo simulado</span><strong data-am-clock>0.00 s</strong></div>
        </div>
      </div>

      <aside class="am-right" aria-label="Detalles de la corrida">
        <div class="am-tabs" role="tablist" aria-label="Detalles">
          <button type="button" role="tab" id="am-tab-run" aria-controls="am-panel-run" aria-selected="true" data-am-tab="run">Corrida</button>
          <button type="button" role="tab" id="am-tab-inspect" aria-controls="am-panel-inspect" aria-selected="false" tabindex="-1" data-am-tab="inspect">Inspección</button>
          <button type="button" role="tab" id="am-tab-trace" aria-controls="am-panel-trace" aria-selected="false" tabindex="-1" data-am-tab="trace">Traza</button>
        </div>
        <div class="am-panel" id="am-panel-run" role="tabpanel" aria-labelledby="am-tab-run" data-am-panel="run">
          <p class="am-label">Petición</p>
          <p class="am-request">Compara nuestras facturas de la nube de abril y mayo. ¿Cuánto aumentó el gasto?</p>
          <p class="am-label">En contexto ahora</p>
          <ul class="am-context" data-am-context><li>vacío</li></ul>
          <p class="am-label">Salida <span class="am-status" data-am-status data-status="idle">esperando</span></p>
          <p class="am-output" data-am-output>Aún no hay respuesta.</p>
          <p class="am-truth" data-am-truth></p>
          <p class="am-honest">Esto es una simulación. El paso del modelo es un guion fijo que lee las tarjetas del carro y elige el siguiente movimiento. Ningún modelo corre en tu navegador. Las facturas, la aritmética y cada comprobación son reales. Los tiempos son costes fijos fijados por la simulación, no mediciones.</p>
          <div class="am-share">
            <button type="button" class="am-btn" data-am-share>Copiar enlace a esta configuración</button>
          </div>
${STUDIO ? STUDIO_PANEL : `          <a class="am-btn am-poster" href="anatomy/inside-an-ai-agent-poster.png" download>Descargar póster</a>`}
        </div>
        <div class="am-panel" id="am-panel-inspect" role="tabpanel" aria-labelledby="am-tab-inspect" data-am-panel="inspect" hidden>
          <div class="am-depth" role="group" aria-label="Nivel de detalle">
            <button type="button" data-am-depth="intro" aria-pressed="true">Principiante</button>
            <button type="button" data-am-depth="deep" aria-pressed="false">Ingeniero</button>
          </div>
          <div class="am-parts">${parts}</div>
          <div class="am-inspect" data-am-inspect aria-live="polite"><p class="am-muted">Haz clic en una parte de la máquina, o elige una de la lista, para ver qué representa en un agente real.</p></div>
        </div>
        <div class="am-panel" id="am-panel-trace" role="tabpanel" aria-labelledby="am-tab-trace" data-am-panel="trace" hidden>
          <p class="am-muted">La impresora del banco escribe las mismas líneas en su cinta.</p>
          <ol class="am-trace" data-am-trace></ol>
        </div>
      </aside>
    </section>
    </div>

    <section class="am-why container">
      <h2>Lo que muestra la máquina</h2>
      <div class="am-why-grid">
        <p><strong>El modelo solo propone.</strong> Lee las tarjetas que recibe e imprime una tira. Nunca abre el mueble ni gira la manivela de la calculadora. Ese trabajo lo hace el runtime, y decide si lo hace o no.</p>
        <p><strong>El conocimiento viene de tres sitios.</strong> El tambor sellado es lo que el modelo aprendió en el entrenamiento. El tambor de memoria es lo que este sistema guardó sobre ti. El mueble guarda tus documentos privados. Solo las tarjetas del carro llegan al modelo.</p>
        <p><strong>Una llamada a herramienta es entrada no confiable.</strong> El medidor de esquema rechaza argumentos malformados, el perno de permiso rechaza herramientas que esta corrida no debe usar, y el temporizador evita que una herramienta lenta detenga la corrida.</p>
        <p><strong>Las comprobaciones viven fuera del modelo.</strong> El verificador recalcula a partir de la evidencia. Desactívalo y una respuesta incorrecta puede salir de la máquina con el mismo aspecto que una correcta.</p>
      </div>
      <div class="am-cta">
        <p>Aprende a construir cada parte desde cero.</p>
        <a class="am-btn am-btn--primary" href="/lesson?path=phases%2F14-agent-engineering%2F01-the-agent-loop">Empieza con el bucle del agente</a>
        <a class="am-btn" href="catalog.html">Explora el curso completo</a>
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
