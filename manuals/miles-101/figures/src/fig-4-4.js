'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const runs = load(path.join(__dirname, '../../capture/gpu/summary/miles-gb10-lab.json')).runs;
const series = [
  { key: 'e6a-base', name: 'vocabulario completo', hue: 'grey', dash: 'dashed' },
  { key: 'e11-topp-topk', name: 'top-p 0.95, top-k 64, en replay', hue: 'green', dash: 'solid' },
];
const med = key => { const v = runs[key].per_step.map(r => r.logprob_abs_diff).sort((a, b) => a - b); return (v[5] + v[6]) / 2; };

module.exports = figure('fig-4-4', {
  height: 330,
  title: 'Replay de los tokens muestreados baja la brecha',
  desc: `Diferencia absoluta media entre las log probabilities del motor y del entrenador, por paso, para 12 pasos con seed 1. Mediana de ${med('e6a-base').toFixed(4)} con el vocabulario completo y ${med('e11-topp-topk').toFixed(4)} con replay de top-p y top-k.`,
}, f => {
  const c = chart(f, { x: 70, y: 56, w: 550, h: 200, xDomain: [0, 11], yDomain: [0.012, 0.0165], xTicks: [0, 3, 6, 9, 11], yTicks: [0.012, 0.013, 0.014, 0.015, 0.016], yFormat: v => v.toFixed(3), xLabel: 'paso', yLabel: 'brecha de logprob, diferencia absoluta media' });
  for (const s of series) c.series(runs[s.key].per_step.map(r => [r.step, r.logprob_abs_diff]), { hue: s.hue, dash: s.dash, name: s.name });
  legend(f, series, 70, 22);
  f.text(70, 316, `Brecha mediana de ${med('e6a-base').toFixed(4)} a ${med('e11-topp-topk').toFixed(4)}, unos ${Math.round((1 - med('e11-topp-topk') / med('e6a-base')) * 100)} por ciento menor. Una seed.`, { size: 12, serif: true });
});