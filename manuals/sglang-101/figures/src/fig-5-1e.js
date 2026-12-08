'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const summary = load(path.join(__dirname, '../../capture/gpu/summary/gb10.json'));
const at16 = key => summary.load[key].points.find(p => p.x === 16);
const series = [
  { key: 'fp8', name: 'FP8', hue: 'green' },
  { key: 'default', name: 'BF16', hue: 'plum' },
  { key: 'eagle3', name: 'EAGLE-3', hue: 'violet' },
];

module.exports = figure('fig-5-1e', {
  height: 340,
  title: 'Cuantiles de TTFT de tres runs con tope de 16',
  desc: 'Curva de cuantiles del tiempo al primer token para las peticiones agrupadas de tres seeds con tope de 16 en un GB10, dibujada desde 51 cuantiles entre 0 y 100 por ciento. BF16 y FP8 suben fuerte cerca de 140 a 240 milisegundos, luego se aplatanan y terminan cerca de 1.2 y 1.7 segundos. EAGLE-3 empieza más tarde, cerca de 580 milisegundos en la mediana, y tiene la cola más corta.',
}, f => {
  const c = chart(f, { x: 66, y: 56, w: 540, h: 230, xScale: 'log10', xDomain: [30, 3000], yDomain: [0, 1], xTicks: [30, 100, 300, 1000, 3000], yTicks: [0, 0.25, 0.5, 0.75, 1], xLabel: 'tiempo al primer token, ms (escala log)', yLabel: 'proporción de peticiones', yFormat: v => `${Math.round(v * 100)}%` });
  f.rule(c.px(30), c.py(0.9), c.px(3000), c.py(0.9), { hue: 'rose', dash: 'dashed' });
  c.note(3000, 0.9, 'P90', { dx: -4, dy: -6, anchor: 'end', hue: 'rose' });
  for (const s of series) {
    const t = at16(s.key).ttft_quantiles_ms;
    c.series(t.map((ms, i) => [ms, summary.quantiles[i]]), { hue: s.hue, dots: false, name: s.key });
  }
  legend(f, series, 66, 22);
});
