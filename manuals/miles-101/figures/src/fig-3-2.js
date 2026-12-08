'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const runs = load(path.join(__dirname, '../../capture/gpu/summary/miles-gb10-lab.json')).runs;
const base = runs['e6a-base'].per_step;
const dapo = runs['e2b-dapo-filter'].per_step;
const work = r => r.rollout_time_s - r.rollout_paused_s;
const dropped = r => r.dropped_all_wrong + r.dropped_all_right;
const median = v => { const s = [...v].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const one = dapo.filter(r => dropped(r) <= 16);
const two = dapo.filter(r => dropped(r) > 16);

module.exports = figure('fig-3-2', {
  height: 340,
  title: 'El filtro cuesta una o dos tandas extra de prompts',
  desc: `Segundos de rollout por paso con el tiempo de pausa del heat guard descontado, para 12 pasos con seed 1. Sin el filtro la mediana era ${median(base.map(work)).toFixed(1)} s. Con el filtro y 48 prompts por tanda, los pasos que descartaron 16 grupos o menos necesitaron una tanda y tomaron una mediana de ${median(one.map(work)).toFixed(1)} s. Los pasos que descartaron más necesitaron una segunda tanda y tomaron ${median(two.map(work)).toFixed(1)} s.`,
}, f => {
  const c = chart(f, { x: 60, y: 56, w: 560, h: 200, xDomain: [0, 11], yDomain: [0, 200], xTicks: [0, 3, 6, 9, 11], yTicks: [0, 100, 200], xLabel: 'paso', yLabel: 'segundos de rollout, pausa descontada' });
  c.series(base.map(r => [r.step, work(r)]), { hue: 'grey', name: 'sin filtro' });
  c.series(dapo.map(r => [r.step, work(r)]), { hue: 'violet', name: 'filtro' });
  c.note(1, work(dapo[1]), 'una tanda', { anchor: 'middle', dy: 18, hue: 'violet', serif: false });
  c.note(7.5, Math.min(work(dapo[7]), work(dapo[8])), 'una tanda', { anchor: 'middle', dy: 18, hue: 'violet', serif: false });
  legend(f, [{ name: 'sin filtro', hue: 'grey' }, { name: 'filtro DAPO, tandas de 48 prompts', hue: 'violet' }], 60, 22);
  f.text(60, 326, `Mediana de ${median(base.map(work)).toFixed(0)} s sin filtro, ${median(one.map(work)).toFixed(0)} s con una tanda, ${median(two.map(work)).toFixed(0)} s con dos.`, { size: 12, serif: true });
});