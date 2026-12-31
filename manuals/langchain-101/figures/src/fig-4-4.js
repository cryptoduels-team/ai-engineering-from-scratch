'use strict';

const path = require('path');
const { figure, color } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const S = load(path.join(__dirname, '../../capture/lab/bench/summary-mac.json'));
const T = S.toolscale.cells;
const Q4 = 'qwen3:4b-instruct-2507-q4_K_M';
const SIZES = [5, 20, 50, 100];
const BLOCKS = [
  ['claude-haiku-5-5', 'Haiku 5.5', ['off', 'on']],
  [Q4, 'Qwen3 4B', ['off', 'on', 'on_desc']],
  ['qwen3:8b', 'Qwen3 8B', ['off', 'on', 'on_desc']],
];
const SEL = { off: 'sin selector', on: 'selector', on_desc: 'selector + lista' };
const SELHUE = { off: 'blue', on: 'plum', on_desc: 'plum' };
const get = (m, n, s) => T[`${m}|${n}|${s}`];

const X0 = 154;
const SQ = 8;
const GW = 10 * SQ + 34;
const GG = 6;
const gx = i => X0 + i * (GW + GG);
const RH = 17;
const Y0 = 46;
const SEP = 12;
const nRows = BLOCKS.reduce((a, [, , s]) => a + s.length, 0);
const height = Y0 + nRows * RH + BLOCKS.length * 18 + (BLOCKS.length - 1) * SEP + 96;
const pass = (m, n, s) => (get(m, n, s) ? get(m, n, s).pass : null);

module.exports = figure('fig-4-4', {
  height,
  title: 'Diez tareas de chain en cuatro conteos de herramientas, con y sin LLMToolSelectorMiddleware',
  desc: `Una cuadrícula de las diez tareas de chain para cada modelo, conteo de herramientas y ajuste del selector, create_agent en el Mac y Claude Haiku 5.5 por la API. Un cuadrado azul o plum es una aprobación, un cuadrado rosa sólido una llamada a un distractor o ninguna llamada a la búsqueda necesaria, un cuadrado rosa claro otro fallo, y un cuadrado negro una ejecución que lanzó. Sin el selector Haiku pasó 10 de 10 en 5, 20, 50 y 100 herramientas, y con él ${[5, 20, 50, 100].map(n => pass('claude-haiku-5-5', n, 'on')).join(', ')}. Qwen3 4B pasó ${SIZES.map(n => pass(Q4, n, 'off')).join(', ')} sin él y ${SIZES.map(n => pass(Q4, n, 'on')).join(', ')} con él. Qwen3 8B solo corrió 5 y 50 herramientas. Las aprobaciones son aprobaciones laxas.`,
}, f => {
  f.kicker(20, 22, 'modelo, ajuste');
  SIZES.forEach((n, i) => {
    f.text(gx(i) + 5 * SQ, 22, `${n} herramientas`, { size: 11, hue: 'ink', anchor: 'middle', weight: 700 });
    f.rule(gx(i), 30, gx(i) + 10 * SQ, 30, { hue: 'ink-mute' });
  });
  let y = Y0;
  BLOCKS.forEach(([m, name, sels], b) => {
    if (b) y += SEP;
    f.beat(b + 1);
    f.text(20, y + 11, name, { size: 11, weight: 700, hue: 'plum' });
    y += 18;
    sels.forEach(s => {
      f.text(20, y + 11, SEL[s], { size: 11, hue: SELHUE[s] });
      SIZES.forEach((n, i) => {
        const c = get(m, n, s);
        if (!c) return;
        c.runs.forEach((r, k) => {
          const bx = gx(i) + k * SQ;
          if (r.p) f.rect(bx, y + 1, SQ - 2, RH - 5, { fill: color(`${SELHUE[s]}-ink`), stroke: 'none' });
          else if (r.c === 'harness_error') f.rect(bx, y + 1, SQ - 2, RH - 5, { fill: color('ink'), stroke: 'none' });
          else if (r.c === 'wrong_tool') f.rect(bx, y + 1, SQ - 2, RH - 5, { fill: color('rose-ink'), stroke: 'none' });
          else f.rect(bx + 0.5, y + 1.5, SQ - 3, RH - 6, { fill: color('rose-fill'), stroke: color('rose-ink') });
        });
        f.text(gx(i) + 10 * SQ + 4, y + 11, String(c.pass), { size: 11, hue: 'ink', weight: 700 });
      });
      y += RH;
    });
  });
  f.beat(0);
  const ly = y + 22;
  f.rect(20, ly - 10, 6, 12, { fill: color('blue-ink'), stroke: 'none' });
  f.rect(28, ly - 10, 6, 12, { fill: color('plum-ink'), stroke: 'none' });
  f.text(40, ly, 'aprobación', { size: 11, serif: true, hue: 'ink-soft' });
  f.rect(86, ly - 10, 6, 12, { fill: color('rose-ink'), stroke: 'none' });
  f.text(120, ly, 'herramienta incorrecta', { size: 11, serif: true, hue: 'ink-soft' });
  f.rect(390.5, ly - 9.5, 5, 11, { fill: color('rose-fill'), stroke: color('rose-ink') });
  f.text(300, ly, 'otro fallo', { size: 11, serif: true, hue: 'ink-soft' });
  f.rect(510, ly - 10, 6, 12, { fill: color('ink'), stroke: 'none' });
  f.text(522, ly, 'lanzó', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, ly + 22, 'El número tras cada grupo cuenta las aprobaciones de 10: 5 búsquedas, distractores y submit_answer.', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, ly + 40, 'selector + lista: nuestro system prompt que agrega el nombre y la descripción de cada herramienta.', { size: 11, serif: true, hue: 'ink-soft' });
});
