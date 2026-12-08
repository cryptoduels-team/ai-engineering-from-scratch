'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const rows = load(path.join(__dirname, '../../capture/gpu/summary/miles-gb10-lab.json')).runs['e6a-base'].per_step;
const clean = rows.filter(r => !r.rollout_paused_s);
const paused = rows.filter(r => r.rollout_paused_s);
const median = values => { const v = [...values].sort((a, b) => a - b); const n = v.length; return n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2; };

module.exports = figure('fig-5-3', {
  height: 340,
  title: 'Una pausa por calor agrega tiempo que no es el trabajo',
  desc: `Segundos de rollout por paso para un run de 12 pasos. ${paused.length} pasos se solaparon con una pausa del heat guard de unos 45 s y tomaron unos 100 s. Los ${clean.length} pasos limpios tuvieron una mediana de ${median(clean.map(r => r.rollout_time_s)).toFixed(1)} s, y los 12 pasos tuvieron una mediana de ${median(rows.map(r => r.rollout_time_s)).toFixed(1)} s.`,
}, f => {
  const c = chart(f, { x: 60, y: 56, w: 560, h: 200, xDomain: [0, 1], yDomain: [0, 120], yTicks: [0, 40, 80, 120], yLabel: 'segundos de rollout' });
  c.bars(rows.map(r => ({ name: String(r.step), value: r.rollout_time_s, hue: r.rollout_paused_s ? 'rose' : 'blue', label: String(Math.round(r.rollout_time_s)) })), { width: 30 });
  f.text(340, 290, 'paso', { size: 11.5, anchor: 'middle', serif: true, hue: 'ink-soft' });
  legend(f, [{ name: 'paso limpio', hue: 'blue' }, { name: 'se solapó con una pausa', hue: 'rose' }], 60, 22);
  f.text(60, 322, `Mediana de todos los pasos ${median(rows.map(r => r.rollout_time_s)).toFixed(1)} s. Mediana de los pasos limpios ${median(clean.map(r => r.rollout_time_s)).toFixed(1)} s.`, { size: 12, serif: true });
});