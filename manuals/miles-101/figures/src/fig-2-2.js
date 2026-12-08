'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const runs = load(path.join(__dirname, '../../capture/gpu/summary/miles-gb10-lab.json')).runs;
const base = runs['e3e-base-frac025'].per_step;
const kept = runs['e3f-no-offload-rollout-frac025'].per_step;
const both = base.filter((r, i) => !r.rollout_paused_s && !kept[i].rollout_paused_s).map(r => r.step);
const items = [];
for (const s of both) {
  items.push({ name: `paso ${s}`, value: base[s].rollout_time_s, hue: 'grey', label: `${base[s].rollout_time_s.toFixed(1)} s` });
  items.push({ name: `paso ${s}`, value: kept[s].rollout_time_s, hue: 'violet', label: `${kept[s].rollout_time_s.toFixed(1)} s` });
}

module.exports = figure('fig-2-2', {
  height: 330,
  title: 'Mantener el motor cargado ahorra uno o dos segundos',
  desc: `Segundos de rollout en los pasos que no tuvieron pausa por calor en ambas corridas de un par del mismo día, seed 1, fracción de memoria del motor 0.25. Offload por defecto contra --no-offload-rollout: ${both.map(s => `paso ${s}, ${base[s].rollout_time_s.toFixed(1)} contra ${kept[s].rollout_time_s.toFixed(1)} s`).join('; ')}.`,
}, f => {
  const c = chart(f, { x: 60, y: 56, w: 560, h: 200, xDomain: [0, 1], yDomain: [0, 80], yTicks: [0, 80], yLabel: 'segundos de rollout, solo pasos limpios' });
  c.bars(items, { width: 52 });
  legend(f, [{ name: 'offload por defecto', hue: 'grey' }, { name: 'motor mantenido cargado', hue: 'violet' }], 60, 22);
  f.text(60, 314, 'Mismo paso, misma longitud de respuesta: la diferencia es de 0.6 a 1.8 s.', { size: 12, serif: true });
});