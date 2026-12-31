'use strict';

const path = require('path');
const { figure, color } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const S = load(path.join(__dirname, '../../capture/lab/bench2/summary-bench2.json'));
const MODELS = [
  ['qwen3:8b', 'Qwen3 8B, Ollama'],
  ['qwen3:14b', 'Qwen3 14B, Ollama'],
  ['gpt-oss:20b', 'gpt-oss 20B, Ollama'],
  ['claude-haiku-5-5', 'Claude Haiku 5.5, API'],
];
const ARMS = [
  ['plain', 'loop plain', 'violet'],
  ['deep', 'deep agent', 'blue'],
  ['ptc', 'deep agent + eval tool', 'green'],
  ['nudge', '+ pide eval', 'indigo'],
];
const BX = 196;
const BW = 110;
const RH = 17;
const Y0 = 56;
const cell = (m, a) => S.ptc[m][a];
const rows = MODELS.map(([m, name]) => [m, name, ARMS.filter(([a]) => cell(m, a))]);
const nRows = rows.reduce((t, r) => t + r[2].length, 0);
const k = v => `${Math.round(v / 1000).toLocaleString('en-US')}k`;
const hay = cell('claude-haiku-5-5', 'ptc');
const hayN = cell('claude-haiku-5-5', 'nudge');
const m8 = cell('qwen3:8b', 'ptc');

module.exports = figure('fig-7-4f', {
  height: Y0 + nRows * RH + MODELS.length * 30 + 76,
  title: 'Conteos de aprobaciones con y sin la eval tool, cuatro modelos en 39 tareas',
  desc: `Barras de la tasa de aprobación en las 39 tareas de chain y sql para un bucle plano, un deep agent, y un deep agent con la herramienta eval, en Qwen3 8B, Qwen3 14B, gpt-oss 20B y Claude Haiku 5.5. Haiku pasó ${hay.pass} de ${hay.n} con la herramienta eval y ${hayN.pass} de ${hayN.n} cuando el prompt la pedía, y Qwen3 8B pasó ${m8.pass} de ${m8.n} con la herramienta eval. Las columnas dan llamadas al modelo, tokens de prompt en miles, y los segundos medianos por tarea.`,
}, f => {
  f.kicker(20, 22, 'aprobaciones de tareas');
  f.kicker(400, 22, 'llamadas', { anchor: 'end' });
  f.kicker(496, 22, 'prompt', { anchor: 'end' });
  f.kicker(596, 22, 'seg/tarea', { anchor: 'end' });
  f.rule(20, 32, 620, 32, { hue: 'ink-mute' });
  let y = Y0;
  rows.forEach(([m, name, arms], g) => {
    f.beat(g + 1);
    f.text(20, y + 4, name, { size: 11, weight: 700, hue: 'plum' });
    y += 20;
    arms.forEach(([a, label, hue]) => {
      const c = cell(m, a);
      f.text(28, y + 9, label, { size: 11, hue: 'ink-soft', max: BX - 36 });
      f.rect(BX, y, BW, RH - 5, { fill: color('panel'), stroke: color('ink-mute') });
      f.rect(BX, y, BW * c.pass / c.n, RH - 5, { fill: color(`${hue}-ink`), stroke: 'none' });
      f.text(BX + BW + 8, y + 9, `${c.pass}/${c.n}`, { size: 11, weight: 700, hue: 'ink' });
      f.text(400, y + 9, String(c.calls_sum), { size: 11, hue: 'ink', anchor: 'end' });
      f.text(496, y + 9, k(c.in_sum), { size: 11, hue: 'ink', anchor: 'end' });
      f.text(596, y + 9, c.wall_med.toFixed(1), { size: 11, hue: 'ink', anchor: 'end' });
      y += RH;
    });
    y += 10;
  });
  f.beat(0);
  f.text(20, y + 6, 'Filas de 12 tareas: las tareas de chain y sql del subconjunto de 30 tareas.', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, y + 22, `Ningún modelo local llamó a eval. Haiku la usó en ${hayN.eval_runs} de ${hayN.n} ejecuciones con nudge.`, { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, y + 38, 'Los segundos locales vienen de un Mac que corría otra carga.', { size: 11, serif: true, hue: 'ink-soft' });
});
