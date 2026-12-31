'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const S = load(path.join(__dirname, '../../capture/lab/bench/summary-mac.json'));
const M = S.main;
const cell = (m, h) => {
  const c = M.cells[`${m}|${h}|0`];
  if (!c) throw new Error(`fig-7-4d: no cell ${m} ${h}`);
  return c;
};
const sq = (x, y, s) => `M${(x - s / 2).toFixed(1)} ${(y - s / 2).toFixed(1)}h${s}v${s}h-${s}z`;
const median = xs => {
  const s = xs.slice().sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const MODELS = [['claude-haiku-5-5', 'Claude Haiku 5.5'], ['claude-sonnet-5-5', 'Claude Sonnet 5.5']];
const ROWS = [['plain', 'cost_u', 'bucle plano, precio de lista', 'violet'], ['plain', 'cost', 'bucle plano, cobrado', 'violet'], ['deep_agent', 'cost_u', 'deep agent, precio de lista', 'blue'], ['deep_agent', 'cost', 'deep agent, cobrado', 'blue']];
const LO = 5e-5;
const HI = 0.2;
const X0 = 200;
const W = 340;
const px = v => X0 + ((Math.log10(v) - Math.log10(LO)) / (Math.log10(HI) - Math.log10(LO))) * W;
const total = (m, h, k) => Object.values(cell(m, h).tasks).reduce((a, r) => a + r[k], 0);
const ratio = (m, k) => total(m, 'deep_agent', k) / total(m, 'plain', k);
const RH = 24;
const Y0 = 70;
const BLOCK = 4 * RH + 56;

module.exports = figure('fig-7-4d', {
  height: Y0 + 2 * BLOCK + 40,
  title: 'Dólares por tarea, bucle plano y deep agent, con y sin caché de prompt',
  desc: `Tiras de puntos de los dólares de cada tarea en escala log, para Claude Haiku 5.5 en 99 tareas y Claude Sonnet 5.5 en 30. El precio de lista es el de los tokens de entrada y salida a la tarifa base. El cobrado es el costo con las lecturas de la caché de prompt que reportó la API. Sobre todas las tareas el deep agent costó ${ratio('claude-haiku-5-5', 'cost_u').toFixed(2)} veces el bucle plano a precio de lista y ${ratio('claude-haiku-5-5', 'cost').toFixed(2)} veces lo cobrado en Haiku, y ${ratio('claude-sonnet-5-5', 'cost_u').toFixed(2)} y ${ratio('claude-sonnet-5-5', 'cost').toFixed(2)} veces en Sonnet.`,
}, f => {
  f.kicker(20, 22, 'dólares por tarea, escala log');
  f.kicker(620, 22, 'todas las tareas', { anchor: 'end' });
  [['$0.0001', 1e-4], ['$0.001', 1e-3], ['$0.01', 1e-2], ['$0.1', 1e-1]].forEach(([label, v]) => {
    f.rule(px(v), 52, px(v), Y0 + 2 * BLOCK - 30, { hue: 'ink-mute', opacity: 0.25 });
    f.text(px(v), 46, label, { size: 11, anchor: 'middle', hue: 'ink-soft' });
  });
  let y = Y0;
  MODELS.forEach(([m, name], g) => {
    f.beat(g + 1);
    f.text(20, y + 10, `${name}, ${cell(m, 'plain').n} tareas`, { size: 11, weight: 700, hue: 'plum' });
    y += 26;
    ROWS.forEach(([h, k, label, hue]) => {
      const vals = Object.values(cell(m, h).tasks).map(r => r[k]);
      f.text(20, y + 4, label, { size: 11, hue });
      f.mark(vals.slice().sort((a, b) => a - b).map((v, i) => sq(px(v), y + ((i % 3) - 1) * 3, 3)).join(''), { hue });
      const md = median(vals);
      f.rule(px(md), y - 8, px(md), y + 8, { hue: 'ink', width: 2 });
      f.text(620, y + 4, `$${total(m, h, k).toFixed(3)}`, { size: 11, hue: 'ink', anchor: 'end', weight: k === 'cost' ? 700 : 400 });
      y += RH;
    });
    f.text(20, y + 6, `deep sobre plain: ${ratio(m, 'cost_u').toFixed(2)}x a precio de lista, ${ratio(m, 'cost').toFixed(2)}x cobrado`, { size: 11, serif: true, hue: 'ink', knock: true });
    y += 38;
  });
  f.beat(0);
  f.text(20, y + 4, 'La marca negra: la tarea mediana. Todas las tareas pasaron en las ocho filas.', { size: 11, serif: true, hue: 'ink-soft' });
});
