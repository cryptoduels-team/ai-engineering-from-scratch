import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "../agent-machine/kit/iso-kit.mjs";
import * as ink from "../agent-machine/kit/ink.mjs";
import * as Gm from "./geometry.mjs";
import * as M from "./model.mjs";
import { ABSTRACT, SPECS } from "./hardware.mjs";
import { NAMES, PART_ORDER, SCENARIOS } from "./content.mjs";
import { W, H } from "./parts.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..");
const OUT = process.argv[2] || join(ROOT, "site", "inside-an-llm-serving-gpu.html");
const ORIGIN = "https://aiengineeringfromscratch.com";
const SLUG = "inside-an-llm-serving-gpu";

const exportsOf = (source) => [...source.matchAll(/^export (?:const|function|let) ([A-Za-z_$][\w$]*)/gm)].map((match) => match[1]);
function module(file, name, replace = []) {
  let source = readFileSync(join(HERE, file), "utf8");
  for (const [from, to] of replace) source = source.replace(from, to);
  return `const ${name} = (() => {\n${source.replace(/^export /gm, "")}\nreturn { ${exportsOf(source).join(", ")} };\n})();`;
}

const RIGS = Gm.build();
const round = (value) => Math.round(value * 1000) / 1000;
const escape = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const PILL = 10.5;
const pillWidth = (text) => text.length * PILL * 0.62 + PILL * 1.6;
function placeLabels(rig) {
  const entries = rig.LABELS.map((label) => ({ label, a: k.iso(label.at, rig.P), w: pillWidth(label.text) }));
  const xs = entries.map((e) => e.a[0]);
  const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
  const out = new Map();
  for (const side of ["left", "right"]) {
    const list = entries.filter((e) => (side === "left" ? e.a[0] < mid : e.a[0] >= mid)).sort((p, q) => p.a[1] - q.a[1]);
    let floor = side === "left" ? 150 : 14;
    const limit = side === "left" ? H - 14 : 280;
    list.forEach((e, i) => {
      const y = Math.min(limit - (list.length - 1 - i) * 24, Math.max(floor, e.a[1] - 40));
      floor = y + 24;
      const x = side === "left" ? 6 + e.w / 2 : W - 6 - e.w / 2;
      out.set(e.label.id, { x, y });
    });
  }
  return rig.LABELS.map((label) => {
    const [ax, ay] = k.iso(label.at, rig.P);
    const { x, y } = label.to ? { x: label.to[0], y: label.to[1] } : out.get(label.id);
    return { id: label.id, text: label.text, stations: label.stations, asm: label.asm, at: label.at, dx: Math.round(x - ax), dy: Math.round(y - ay) };
  });
}

const rigData = {};
let layers = "";
for (const [name, rig] of Object.entries(RIGS)) {
  const items = rig.items.map((item) => ({ id: item.id, asm: item.asm, key: round(item.key) }));
  rigData[name] = { items, EXPLODE: rig.EXPLODE, ASSEMBLIES: rig.ASSEMBLIES, LABELS: placeLabels(rig), WAYPOINTS: rig.WAYPOINTS, FLOWS: rig.FLOWS, LAUNCH: rig.LAUNCH, HOT: rig.HOT, P: rig.P, V: rig.V, CHIPS: rig.CHIPS, SM_COUNT: rig.SM_COUNT };
  const sorted = rig.items.slice().sort((a, b) => a.key - b.key);
  layers += `<g data-rig="${name}"${name === "l4" ? "" : ' style="display:none"'}><g data-layer filter="url(#gm-hand)">${sorted.map((item) => `<g data-i="${item.id}" data-asm="${item.asm}">${item.svg}</g>`).join("")}</g></g>`;
}

const LABEL = "Una GPU NVIDIA que sirve a un modelo de lenguaje, dibujada en vista isométrica a partir de sus piezas publicadas. La vista L4 muestra una placa host con un puerto de red, una CPU host y un riser PCIe Gen4 x16, y la tarjeta L4 con su die AD104 de 58 SMs, una banda L2 de 48 MB, seis paquetes GDDR6, el sustrato, las bolas de soldadura y un disipador pasivo translúcido. La vista GB10 muestra una placa con un puerto de red, el paquete GB10 con un dielet de CPU de 20 núcleos Arm y un dielet de GPU unidos por NVLink-C2C, ocho paquetes LPDDR5X y un disipador translúcido. Las celdas coloreadas de los paquetes de memoria muestran los pesos, el pool KV y esta petición.";
const FILTER = ink.wobbleFilter("gm-hand", 1.6);
const GAUGE = `<g class="gauge" data-gauge transform="translate(6 4)"><rect class="gauge-bg" x="0" y="0" width="140" height="132" rx="3"/><text class="gauge-title" x="70" y="17" text-anchor="middle">LECTURA DE MEMORIA</text><path class="gauge-arc" d="M20 92A50 50 0 0 1 120 92"/><path class="gauge-fill" data-gauge-fill d=""/><line class="gauge-needle" data-gauge-needle x1="70" y1="92" x2="26" y2="92"/><circle class="gauge-hub" cx="70" cy="92" r="4"/><text class="gauge-value" data-gauge-value x="70" y="115" text-anchor="middle">inactivo</text><text class="gauge-peak" data-gauge-peak x="70" y="127" text-anchor="middle">de 300 GB/s pico</text></g>`;
const cutWeights = Array.from({ length: 13 }, (_, i) => `<rect class="cut-cell" data-cw data-c="w" x="${8 + i * 12.4}" y="34" width="10.6" height="10" rx="1"/>`).join("");
const cutKv = Array.from({ length: 26 }, (_, i) => `<rect class="cut-cell" data-ck data-c="free" x="${8 + (i % 13) * 12.4}" y="${70 + Math.floor(i / 13) * 12}" width="10.6" height="10" rx="1"/>`).join("");
const CUT = `<path class="cut-lead" data-clead d=""/><g class="cut" data-cut transform="translate(762 300)"><rect class="cut-bg" x="0" y="0" width="232" height="122" rx="3"/><text class="cut-title" x="8" y="14">VENTANA DE CORTE · DENTRO DE LA MEMORIA</text><text class="cut-cap" x="8" y="30">pesos</text>${cutWeights}<text class="cut-cap" x="8" y="66">pool KV</text>${cutKv}<rect class="cut-sm" data-csm x="186" y="30" width="38" height="56" rx="2"/><text class="cut-smtext" x="205" y="62" text-anchor="middle">SMs</text><path class="cut-arrow" d="M170 39H184M205 86V100H172M172 100L178 96M172 100L178 104M184 39L179 35M184 39L179 43"/><text class="cut-tok" data-ctok x="8" y="114"></text></g><text class="sound" data-sound></text>`;
const svg = k.figureSvg({ width: W, height: H, label: LABEL, body: `${FILTER}${layers}${CUT}${GAUGE}<g data-pills></g>`, className: "gm-svg" }).replace("<svg ", "<svg data-gm-svg ");

const PALETTE_LABEL = { green: "verde", blue: "azul", black: "negra", red: "roja", purple: "morada" };
const PALETTES = { green: ["#6fbf7c", "#4a9a5a", "#163a22"], blue: ["#6f9fd8", "#4a78b8", "#142a4a"], black: ["#6a6e76", "#45484f", "#141518"], red: ["#e07a6a", "#c0503f", "#4a1a12"], purple: ["#a98bd6", "#8461b8", "#2e1a48"] };
const STATIONS = ["ingress", "tokenizer", "scheduler", "detok", "link", "sms", "weights", "pool"];
const NOTE = {
  "not published: NVIDIA gives 6,144 CUDA cores, not the SM count": "sin publicar: NVIDIA da 6,144 núcleos CUDA, no el conteo de SMs",
  "Appendix D, Table 5: 49152 KB": "Apéndice D, tabla 5: 49152 KB",
  "Appendix D, Table 5": "Apéndice D, tabla 5",
  "Ada Fourth-Generation Tensor Core": "Tensor Core de cuarta generación de Ada",
  "AD102: 12 32-bit memory controllers for 384 bits": "AD102: 12 controladores de memoria de 32 bits para 384 bits",
  "Table 2": "Tabla 2",
  "Table 1": "Tabla 1",
  "Figure 3": "Figura 3",
  "Product Specifications": "Especificaciones del producto",
  "Specifications": "Especificaciones",
  "Compute Performance": "Rendimiento de cómputo",
  "Compute Performance: 16 channels (256 bit) LPDDR5X 8533": "Rendimiento de cómputo: 16 canales (256 bits) LPDDR5X 8533",
  "NVIDIA GB10 table": "tabla de NVIDIA GB10",
  "GB10 GPU: large graphics L2": "GPU GB10: L2 de gráficos grande",
  "GB10 GPU": "GPU GB10",
  "GB10 TDP, CPU and GPU": "TDP del GB10, CPU y GPU",
};
const note = (text) => NOTE[text] || text;
const specRows = (gpu) => {
  const s = SPECS[gpu];
  const rows = gpu === "l4"
    ? [["Die", s.architecture], ["SMs", s.sms, `${s.gpcs.value} GPCs, ${s.tpcs.value} TPCs`], ["Tensor Cores", s.tensorCores, `4 por SM, ${s.tensorGen.value}`], ["Caché L2", s.l2MB, "MB"], ["Memoria", s.memory], ["Bus", s.busBits, "bits, controladores de 32 bits"], ["Ancho de banda", s.bandwidthGBs, "GB/s pico"], ["Enlace host", s.interconnect], ["Potencia", s.tdpW, "W, enfriamiento pasivo"], ["Frecuencias", s.clocksMHz, "MHz"]]
    : [["Chip", s.architecture], ["CPU", s.cpu], ["GPU", s.cudaCores, `núcleos CUDA, ${s.tensorGen.value} Tensor Cores; conteo de SMs sin publicar`], ["L2 de GPU", s.l2MB, "MB"], ["Cachés de la CPU", s.cpuL3MB, `MB L3, más una caché de sistema de ${s.slcMB.value} MB`], ["Memoria", s.memory], ["Bus", s.busBits, `bits, ${s.channels.value} canales`], ["Ancho de banda", s.bandwidthGBs, "GB/s pico"], ["Enlace del chip", s.interconnect, `${s.c2cGBs.value} GB/s para la GPU`], ["Potencia", s.tdpW, "W para el chip"]];
  const DOCS = { l4Page: "Página del producto NVIDIA L4", l4Brief: "Resumen del producto NVIDIA L4 PB-11316-001", ada: "Libro blanco de la arquitectura GPU NVIDIA Ada", sparkPage: "Página del producto NVIDIA DGX Spark", sparkGuide: "Guía del usuario de NVIDIA DGX Spark", gb10HotChips: "Charla de NVIDIA GB10, Hot Chips 2025" };
  return rows.map(([label, entry, unit]) => `<dt>${escape(label)}</dt><dd>${escape(String(entry.value).toLocaleString("en-US"))}${unit ? ` ${escape(unit)}` : ""}<small>${escape(DOCS[entry.source])}, ${escape(note(entry.where))}</small></dd>`).join("");
};

const DATA = {
  rigs: rigData,
  STATIONS,
  PALETTES,
  dense: { l4: true, gb10: false },
  specs: { l4: { name: "NVIDIA L4" }, gb10: { name: "NVIDIA GB10" } },
  machine: { l4: { model: M.MACHINE.l4.model }, gb10: { model: M.MACHINE.gb10.model } },
};

const script = [
  module("../agent-machine/kit/iso-kit.mjs", "K"),
  module("../agent-machine/kit/ink.mjs", "Ink", [['import { iso, segment, slabOf, solidSvg } from "./iso-kit.mjs";', "const { iso, segment, slabOf, solidSvg } = K;"]]),
  module("content.mjs", "C"),
  module("hardware.mjs", "Hw"),
  module("data.mjs", "Dt"),
  module("model.mjs", "M", [['import { ENV, LOGS, RUNS, SOURCES } from "./data.mjs";', "const { ENV, LOGS, RUNS, SOURCES } = Dt;"], ['import { SPECS } from "./hardware.mjs";', "const { SPECS } = Hw;"]]),
  `const D = ${JSON.stringify(DATA)};`,
  readFileSync(join(HERE, "live.js"), "utf8"),
].join("\n");
const wrapped = `(() => {\n${script}\n})();`;

const TITLE = "Dentro de una GPU que sirve LLMs";
const HOOK = "La decodificación lee cada peso por cada token. Observa cómo los bytes salen de los chips de memoria y descubre por qué el ancho de banda de la memoria marca la velocidad.";
const SUB = "L4 o GB10. BF16 o FP8. Llena el pool. Rompe el enfriamiento.";
const DESCRIPTION = "Explora cómo una NVIDIA L4 y una NVIDIA GB10 ejecutan un modelo de lenguaje con SGLang. Sigue la solicitud desde la CPU por PCIe o NVLink-C2C. Observa la memoria reservada para la caché KV, el procesamiento inicial del prompt en los multiprocesadores y la lectura de pesos al generar cada token. Las capacidades y velocidades se midieron para el manual SGLang 101.";

const parts = PART_ORDER.map((part, i) => `<button type="button" class="gm-part" data-gm-part="${part}" aria-pressed="false"><span class="gm-part-n">${String(i + 1).padStart(2, "0")}</span><strong>${escape(typeof NAMES[part] === "string" ? NAMES[part] : NAMES[part].l4.replace("PCIE GEN4 X16", "ENLACE"))}</strong></button>`).join("");
const scenarios = SCENARIOS.map((item) => `<button type="button" class="gm-scenario" data-gm-scenario='${escape(JSON.stringify(item.config))}'><strong>${escape(item.label)}</strong><span>${escape(item.note)}</span></button>`).join("");
const option = (value, text, on = false) => `<option value="${value}"${on ? " selected" : ""}>${escape(text)}</option>`;

const STEP = `<div class="gm-step" aria-label="Un paso de decodificación">
          <div class="gm-step-bar"><i data-step-read></i><i data-step-rest></i><b data-step-cursor></b></div>
          <p data-step-text></p>
        </div>`;
const plate = k.plateHtml({
  fig: "FIG_GPU · simulación interactiva",
  title: "GPU que sirve un LLM",
  hint: "Clic en una pieza · Espacio ejecuta · → avanza pasos",
  readout: "listo",
  body: `<div class="gm-stage" data-gm-stage tabindex="0" role="group" aria-label="Máquina GPU. Espacio o Enter ejecuta o pausa. Flecha derecha avanza un paso. E explota la máquina. B rompe una pieza. R la repara. Haz clic en una pieza para inspeccionarla.">${svg}</div>`,
});

const legend = [["w", "pesos"], ["r", "lectura en este paso"], ["kv", "pool: otras peticiones"], ["me", "pool: esta petición"], ["pre", "pool: prefijo reutilizado"], ["free", "pool: libre"]].map(([c, text]) => `<li><i class="gm-key" data-c="${c}"></i>${escape(text)}</li>`).join("");
const abstract = (gpu) => ABSTRACT[gpu].map((line) => `<li>${escape(line)}</li>`).join("");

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
  <link href="https://fonts.googleapis.com/css2?family=VT323&family=Caveat:wght@600&family=Source+Serif+4:ital,opsz,wght@0,8..60,400..700;1,8..60,400..700&family=JetBrains+Mono:wght@400;500;700&display=swap" rel="stylesheet">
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
  <style>${k.ISO_CSS}${ink.INK_CSS}${readFileSync(join(HERE, "materials.css"), "utf8")}${readFileSync(join(HERE, "page.css"), "utf8")}</style>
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

  <main id="main" class="gm">
    <div class="gm-screen">
    <section class="gm-hero">
      <p class="gm-eyebrow">FIG_GPU · Una simulación interactiva</p>
      <div class="gm-hero-row">
        <h1>${TITLE}</h1>
        <p class="gm-hook">${escape(HOOK)} <span class="gm-sub">${escape(SUB)}</span></p>
      </div>
    </section>

    <section class="gm-app" aria-label="La máquina">
      <div class="gm-toolbar" role="group" aria-label="Controles de la máquina">
        <div class="gm-buttons">
          <button type="button" class="gm-btn gm-btn--primary" data-gm-run aria-pressed="false">Ejecutar</button>
          <button type="button" class="gm-btn" data-gm-step>Paso</button>
          <button type="button" class="gm-btn gm-btn--break" data-gm-break>Romper</button>
          <button type="button" class="gm-btn" data-gm-repair>Reparar</button>
          <button type="button" class="gm-btn" data-gm-explode aria-pressed="false">Desarmar</button>
          <button type="button" class="gm-btn" data-gm-reset>Reiniciar</button>
          <div class="gm-speed" role="group" aria-label="Velocidad de animación">
            <span>Velocidad</span>
            <button type="button" data-gm-speed="0.5" aria-pressed="false">½×</button>
            <button type="button" data-gm-speed="1" aria-pressed="true">1×</button>
            <button type="button" data-gm-speed="2" aria-pressed="false">2×</button>
            <button type="button" data-gm-speed="4" aria-pressed="false">4×</button>
          </div>
        </div>
        <div class="gm-switches">
          <label class="gm-select"><span>GPU</span><select id="gm-gpu">${option("l4", "NVIDIA L4", true)}${option("gb10", "NVIDIA GB10")}</select></label>
          <label class="gm-select"><span>Pesos</span><select id="gm-dtype">${option("bf16", "BF16", true)}${option("fp8", "FP8")}</select></label>
          <label class="gm-select"><span>Fracción de memoria</span><select id="gm-frac" data-gpu="l4">${option("0.85", "0.85 (predeterminado)", true)}${option("0.74", "0.74 (menor)")}</select></label>
          <label class="gm-select"><span>Carga</span><select id="gm-workload">${option("unique", "Prompts únicos", true)}${option("shared", "Prompt de sistema compartido")}</select></label>
          <label class="gm-select gm-range" data-gm-users-wrap><span>Usuarios</span><input type="range" id="gm-users" min="0" max="${M.USERS.length - 1}" step="1" value="${M.USERS.indexOf(M.DEFAULTS.users)}" aria-label="Usuarios concurrentes"><output data-gm-users-out>${M.DEFAULTS.users}</output></label>
          <label class="gm-select" data-gm-shared-wrap hidden><span>Tokens compartidos</span><select id="gm-shared">${M.SHARED.map((s) => option(s, s.toLocaleString("en-US"), s === M.DEFAULTS.shared)).join("")}</select></label>
          <label class="gm-switch"><input type="checkbox" id="gm-graphs" checked><span>CUDA graphs</span></label>
          <label class="gm-switch"><input type="checkbox" id="gm-radix" checked><span>Caché radix</span></label>
          <label class="gm-switch"><input type="checkbox" id="gm-clock"><span>Tarjeta caliente</span></label>
        </div>
        <p class="gm-sr" data-gm-live aria-live="polite"></p>
      </div>

      <aside class="gm-left" aria-label="Pasos y escenarios">
        <div class="gm-mode" role="group" aria-label="Modo de reproducción"><button type="button" data-gm-mode="manual" aria-pressed="true">Manual</button><button type="button" data-gm-mode="auto" aria-pressed="false">Auto</button></div>
        <ol class="gm-steps">${M.STEPS.map((step, i) => `<li><button type="button" class="gm-stepbtn" data-gm-stepbtn="${i}" data-status="${i ? "later" : "next"}"${i ? " disabled" : ""}><span class="gm-num">${i + 1}</span><span class="gm-stepname">${escape(step.name)}</span></button></li>`).join("")}</ol>
        <a href="#" class="gm-restart" data-gm-restart>Empezar de nuevo</a>
        <h2 class="gm-gap">Intenta romperla</h2>
        <p class="gm-muted">Cada opción ajusta los controles y repite la solicitud. Las cifras proceden de mediciones reales.</p>
        <div class="gm-scenarios">${scenarios}</div>
        <div class="gm-look gm-look--side" role="group" aria-label="Estilo de la figura">
          <label>Tremolineo a mano <input type="range" id="gm-wobble" min="0" max="5" step="0.1" value="1.6"></label>
          <span class="gm-swatches" role="group" aria-label="Color de la máscara de soldadura">Placa ${Object.keys(PALETTES).map((name) => `<button type="button" class="gm-sw" data-gm-pal="${name}" aria-label="${PALETTE_LABEL[name]}" aria-pressed="${name === "green"}"></button>`).join("")}</span>
          <label class="gm-switch"><input type="checkbox" id="gm-labels" checked><span>Etiquetas</span></label>
        </div>
      </aside>

      <div class="gm-center">
        <p class="gm-hintbar"><span data-gm-hint>1. Una pregunta entra por el cable.</span><span class="gm-badge" data-gm-badge title="Velocidad de animación frente al tiempo medido">listo</span></p>
        <div class="gm-figure iso iso-ink">${plate}</div>
        <p class="gm-flash" data-gm-flash aria-live="polite"></p>
        <p class="gm-idea"><strong>La idea grande</strong>La memoria, no la matemática, marca la velocidad de la decodificación, y el pool KV marca cuántos usuarios caben.</p>
        ${STEP}
        <p class="gm-now"><span>Ahora</span><strong data-gm-stage-name>Listo</strong></p>
      </div>

      <aside class="gm-right" aria-label="Detalles de la ejecución">
        <div class="gm-readouts gm-readouts--side" aria-label="Lecturas en vivo">
          <div class="gm-readout"><span>Pool KV</span><strong data-gm-pool>0</strong></div>
          <div class="gm-readout"><span>Peticiones</span><strong data-gm-running>0</strong></div>
          <div class="gm-readout"><span>Tokens por paso</span><strong data-gm-tps>0</strong></div>
          <div class="gm-readout"><span>Lectura de pesos</span><strong data-gm-share>0</strong></div>
          <div class="gm-readout"><span>Tiempo por token</span><strong data-gm-tpot>0</strong></div>
          <div class="gm-readout"><span>Primer token</span><strong data-gm-ttft>0</strong></div>
          <div class="gm-readout"><span>Salida</span><strong data-gm-toks>0</strong></div>
          <div class="gm-readout"><span>Reloj</span><strong data-gm-clock>0</strong></div>
        </div>
        <div class="gm-tabs" role="tablist" aria-label="Detalles">
          <button type="button" role="tab" id="gm-tab-run" aria-controls="gm-panel-run" aria-selected="true" data-gm-tab="run">Ejecución</button>
          <button type="button" role="tab" id="gm-tab-memory" aria-controls="gm-panel-memory" aria-selected="false" tabindex="-1" data-gm-tab="memory">Memoria</button>
          <button type="button" role="tab" id="gm-tab-inspect" aria-controls="gm-panel-inspect" aria-selected="false" tabindex="-1" data-gm-tab="inspect">Inspección</button>
          <button type="button" role="tab" id="gm-tab-trace" aria-controls="gm-panel-trace" aria-selected="false" tabindex="-1" data-gm-tab="trace">Trazas</button>
          <button type="button" role="tab" id="gm-tab-specs" aria-controls="gm-panel-specs" aria-selected="false" tabindex="-1" data-gm-tab="specs">Especificaciones</button>
        </div>
        <div class="gm-panel" id="gm-panel-run" role="tabpanel" aria-labelledby="gm-tab-run" data-gm-panel="run">
          <p class="gm-label">Máquina</p>
          <p class="gm-work" data-gm-model></p>
          <p class="gm-label">Carga</p>
          <p class="gm-work" data-gm-work></p>
          <p class="gm-label">Resultado <span class="gm-status" data-gm-status data-status="served">atendida</span></p>
          <p class="gm-truth" data-gm-outcome></p>
          <p class="gm-muted" data-gm-measured></p>
          <p class="gm-honest">Esta es una simulación. La página no ejecuta un modelo en tu navegador. Las cifras proceden de las pruebas de SGLang 101 en una NVIDIA L4 y una NVIDIA GB10 con tres semillas distintas. Se muestra la mediana de cada medida: memoria reservada, tamaño de los pesos y de los fragmentos, duración de cada paso, tiempo hasta el primer token y rendimiento. El número de solicitudes admitidas y la proporción de tiempo que ocupa la lectura de pesos se calculan a partir de esas medidas y del ancho de banda publicado. La página indica qué configuraciones no se midieron. La animación avanza a un ritmo que facilita la lectura, no a la velocidad real.</p>
          <div class="gm-share">
            <button type="button" class="gm-btn" data-gm-copy>Copiar el enlace de esta configuración</button>
          </div>
          <a class="gm-btn gm-poster" href="anatomy/${SLUG}-poster.png" download>Descargar el póster</a>
        </div>
        <div class="gm-panel" id="gm-panel-memory" role="tabpanel" aria-labelledby="gm-tab-memory" data-gm-panel="memory" hidden>
          <ul class="gm-legend">${legend}</ul>
          <ul class="gm-memory" data-gm-memory></ul>
          <p class="gm-muted" data-gm-memory-note></p>
        </div>
        <div class="gm-panel" id="gm-panel-inspect" role="tabpanel" aria-labelledby="gm-tab-inspect" data-gm-panel="inspect" hidden>
          <div class="gm-parts">${parts}</div>
          <div class="gm-inspect" data-gm-inspect aria-live="polite"><p class="gm-muted">Selecciona una pieza de la máquina, o elige una de la lista, para ver qué hace en una petición.</p></div>
        </div>
        <div class="gm-panel" id="gm-panel-trace" role="tabpanel" aria-labelledby="gm-tab-trace" data-gm-panel="trace" hidden>
          <p class="gm-muted">Una línea por cada paso de la petición.</p>
          <ol class="gm-trace" data-gm-trace></ol>
        </div>
        <div class="gm-panel" id="gm-panel-specs" role="tabpanel" aria-labelledby="gm-tab-specs" data-gm-panel="specs" hidden>
          <p class="gm-label">NVIDIA L4</p>
          <dl class="gm-specs">${specRows("l4")}</dl>
          <ul class="gm-abstract">${abstract("l4")}</ul>
          <p class="gm-label">NVIDIA GB10</p>
          <dl class="gm-specs">${specRows("gb10")}</dl>
          <ul class="gm-abstract">${abstract("gb10")}</ul>
          <p class="gm-source-line">Fuentes de hardware: la página del producto y el resumen del producto NVIDIA L4, el libro blanco de la arquitectura GPU NVIDIA Ada, la página del producto y la guía del usuario de NVIDIA DGX Spark, y la charla de NVIDIA GB10 en Hot Chips 2025.</p>
        </div>
      </aside>
    </section>
    </div>

    <section class="gm-why container">
      <h2>Qué muestra la máquina</h2>
      <div class="gm-why-grid">
        <p><strong>La decodificación es una lectura de memoria.</strong> En la L4, un paso de decodificación de Qwen3-8B en BF16 lee 16.41 GB de pesos. A los 300 GB/s pico eso toma 54.7 ms, y el paso medido con un usuario tomó 60.16 ms. Los SMs esperan por los bytes.</p>
        <p><strong>Menos bytes, pasos más rápidos.</strong> Los pesos FP8 ocupan 8.81 GB en la L4. El paso con un usuario bajó a 39.66 ms, y la memoria liberada agrandó el pool KV de 24,094 a 142,369 tokens. A 64 usuarios la salida subió de 250.85 a 735.91 tok/s.</p>
        <p><strong>El pool decide quién corre.</strong> El scheduler admite una petición solo cuando el pool tiene espacio. A 64 usuarios el pool BF16 sostiene 37 peticiones y el resto espera. Con una fracción de memoria de 0.74, cuatro prefijos de 2,048 tokens ya no caben, y el primer token mediano tomó 12.6 s, frente a 0.47 s con 1,024 tokens compartidos.</p>
        <p><strong>Los huecos de lanzamiento son pequeños.</strong> Sin CUDA graphs, cada lanzamiento de kernel cruza desde el host. En la L4 eso sumó 0.47 ms a un paso de 60 ms con un usuario. Comparado con la lectura de pesos, la ruta de lanzamiento apenas importa.</p>
      </div>
      <div class="gm-cta">
        <p>Mídelo en tu propia GPU.</p>
        <a class="gm-btn gm-btn--primary" href="manual-sglang-101.html">Lee el manual de SGLang 101</a>
        <a class="gm-btn" href="/lesson?path=${encodeURIComponent("phases/17-infrastructure-and-production/09-production-quantization")}">Cuantización en producción</a>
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
const count = Object.values(RIGS).map((rig) => `${rig.name} ${rig.items.length} items`).join(", ");
console.log(M.selfCheck());
console.log("wrote", OUT, (html.length / 1024).toFixed(0) + " KB", count);
