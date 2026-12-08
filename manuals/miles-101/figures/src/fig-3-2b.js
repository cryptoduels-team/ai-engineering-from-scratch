'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const runs = load(path.join(__dirname, '../../capture/gpu/summary/miles-gb10-lab.json')).runs;
const base = runs['e6a-base'].per_step;
const dapo = runs['e2b-dapo-filter'].per_step;
const mean = v => v.reduce((a, b) => a + b, 0) / v.length;

module.exports = figure('fig-3-2b', {
  height: 340,
  title: 'La recompensa antes del filtro se leía más alta',
  desc: `Recompensa media por paso sobre cada respuesta que el motor terminó, para 12 pasos con seed 1. Sin el filtro: ${mean(base.map(r => r.reward)).toFixed(3)} de media. Con el filtro, contado antes de que descartara algún grupo: ${mean(dapo.map(r => r.reward_all_samples)).toFixed(3)}.`,
}, f => {
  const c = chart(f, { x: 60, y: 56, w: 560, h: 200, xDomain: [0, 11], yDomain: [0.5, 0.8], xTicks: [0, 3, 6, 9, 11], yTicks: [0.5, 0.6, 0.7, 0.8], xLabel: 'paso', yLabel: 'recompensa media de las respuestas terminadas' });
  c.series(base.map(r => [r.step, r.reward]), { hue: 'grey', name: 'sin filtro' });
  c.series(dapo.map(r => [r.step, r.reward_all_samples]), { hue: 'violet', name: 'filtro' });
  legend(f, [{ name: 'sin filtro', hue: 'grey' }, { name: 'filtro DAPO, antes del filtro', hue: 'violet' }], 60, 22);
  f.text(60, 326, `Media de 12 pasos: ${mean(base.map(r => r.reward)).toFixed(3)} sin filtro, ${mean(dapo.map(r => r.reward_all_samples)).toFixed(3)} con él. Una seed.`, { size: 12, serif: true });
});