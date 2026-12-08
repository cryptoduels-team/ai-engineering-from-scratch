'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const runs = load(path.join(__dirname, '../../capture/gpu/summary/miles-gb10-lab.json')).runs;
const steady = name => {
  const later = runs[name].per_step.filter(p => p.step >= 2);
  const mean = key => later.reduce((a, p) => a + p[key], 0) / later.length;
  return { update_weights_time_s: mean('update_weights_time_s'), sleep_time_s: mean('sleep_time_s'), wake_up_time_s: mean('wake_up_time_s') };
};
const small = steady('e4-0.6b');
const large = steady('e4-1.7b');
const times = key => (large[key] / small[key]).toFixed(1);
const items = [];
for (const [key, name] of [['update_weights_time_s', 'update'], ['sleep_time_s', 'offload'], ['wake_up_time_s', 'onload']]) {
  items.push({ name: `${name} 0.6B`, value: small[key], hue: 'blue', label: `${small[key].toFixed(2)} s` });
  items.push({ name: `${name} 1.7B`, value: large[key], hue: 'violet', label: `${large[key].toFixed(2)} s` });
}

module.exports = figure('fig-2-4', {
  height: 330,
  title: 'Un modelo más grande cuesta más offloadar que actualizar',
  desc: `Segundos medios de los pasos 2 y 3 de 4 pasos cortos, tras dos pasos de calentamiento. Actualización de pesos: ${small.update_weights_time_s.toFixed(2)} s para Qwen3-0.6B y ${large.update_weights_time_s.toFixed(2)} s para Qwen3-1.7B. Offload del entrenador: ${small.sleep_time_s.toFixed(2)} y ${large.sleep_time_s.toFixed(2)} s. Onload del entrenador: ${small.wake_up_time_s.toFixed(2)} y ${large.wake_up_time_s.toFixed(2)} s.`,
}, f => {
  const c = chart(f, { x: 60, y: 56, w: 560, h: 200, xDomain: [0, 1], yDomain: [0, 4], yTicks: [0, 2, 4], yLabel: 'segundos, media de los pasos 2 y 3' });
  c.bars(items, { width: 52 });
  legend(f, [{ name: 'Qwen3-0.6B', hue: 'blue' }, { name: 'Qwen3-1.7B, 2.8 veces el tamaño', hue: 'violet' }], 60, 22);
  f.text(60, 314, `La actualización creció ${times('update_weights_time_s')} veces; offload y onload, ${times('sleep_time_s')} y ${times('wake_up_time_s')} veces.`, { size: 12, serif: true });
});