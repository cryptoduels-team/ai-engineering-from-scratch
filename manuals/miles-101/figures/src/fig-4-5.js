'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const runs = load(path.join(__dirname, '../../capture/gpu/summary/miles-gb10-lab.json')).runs;
const series = [
  { key: 'e6a-base', name: 'por defecto', hue: 'grey', dash: 'dashed' },
  { key: 'e6b-det-triton', name: 'determinista, Triton', hue: 'violet', dash: 'solid' },
  { key: 'e6d-det-triton-repeat', name: 'igual, segundo run', hue: 'plum', dash: 'dotted' },
  { key: 'e6c-det-flashinfer', name: 'determinista, FlashInfer', hue: 'indigo', dash: 'dashed' },
];

module.exports = figure('fig-4-5', {
  height: 350,
  title: 'La inferencia determinista se repite, y la brecha queda',
  desc: 'Brecha de logprob por paso para cuatro runs de 12 pasos con seed 1. Los cuatro se mantienen entre 0.0145 y 0.0160. Los dos runs de Triton empiezan en el mismo valor, 0.015404, y luego se separan.',
}, f => {
  const c = chart(f, { x: 70, y: 72, w: 550, h: 200, xDomain: [0, 11], yDomain: [0.0144, 0.0162], xTicks: [0, 3, 6, 9, 11], yTicks: [0.0145, 0.015, 0.0155, 0.016], yFormat: v => v.toFixed(4), xLabel: 'paso', yLabel: 'brecha de logprob' });
  for (const s of series) c.series(runs[s.key].per_step.map(r => [r.step, r.logprob_abs_diff]), { hue: s.hue, dash: s.dash, name: s.name, r: 2.4 });
  c.note(0.2, 0.01612, 'paso 0: ambos runs de Triton dieron 0.015404', { hue: 'violet' });
  legend(f, series.slice(0, 2), 70, 20);
  legend(f, series.slice(2), 70, 40);
  f.text(70, 332, 'El motor se repite a sí mismo. Aun así, no calcula como el entrenador.', { size: 12, serif: true });
});