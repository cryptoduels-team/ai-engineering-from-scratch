'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const run = load(path.join(__dirname, '../../capture/gpu/summary/miles-gb10-lab.json')).runs['plain-48'];
const m = run.median_unpaused;
const v = key => m[key].median;
const phases = ['rollout_time_s', 'wake_up_time_s', 'train_time_s', 'sleep_time_s', 'update_weights_time_s'];
const total = phases.reduce((sum, key) => sum + v(key), 0);
const residuals = run.per_step
  .filter(row => row.step_paused_s === 0 && ['step_time_s', ...phases].every(key => typeof row[key] === 'number'))
  .map(row => row.step_time_s - phases.reduce((sum, key) => sum + row[key], 0))
  .sort((a, b) => a - b);
const middle = Math.floor(residuals.length / 2);
const untimed = residuals.length % 2 ? residuals[middle] : (residuals[middle - 1] + residuals[middle]) / 2;

module.exports = figure('fig-8-4', {
  height: 330,
  title: 'El motor y el entrenador se turnan sobre una memoria',
  desc: `Un paso colocativo dibujado a escala desde las medianas de fase de 48 pasos de una corrida hecha antes de agregar el heat guard. El motor sostiene sus pesos y su KV cache durante el rollout, ${v('rollout_time_s').toFixed(1)} s, y luego los devuelve. El entrenador mueve su estado a la GPU en ${v('wake_up_time_s').toFixed(2)} s, entrena en ${v('train_time_s').toFixed(1)} s, de los cuales ${v('log_probs_time_s').toFixed(1)} s calculan las log probabilities, y mueve su estado fuera en ${v('sleep_time_s').toFixed(2)} s. El motor vuelve a cargar y recibe los nuevos pesos en ${v('update_weights_time_s').toFixed(2)} s. Sobre los mismos ${residuals.length} pasos, una mediana de ${untimed.toFixed(1)} s de cada paso de ${v('step_time_s').toFixed(1)} s no tiene temporizador.`,
}, f => {
  const x0 = 160;
  const w = 460;
  const px = t => x0 + (t / total) * w;
  const t1 = v('rollout_time_s');
  const t2 = t1 + v('wake_up_time_s');
  const t3 = t2 + v('train_time_s');
  const t4 = t3 + v('sleep_time_s');
  const t5 = t4 + v('update_weights_time_s');

  f.kicker(20, 28, 'medianas de fase de 48 pasos, a escala');
  f.text(20, 74, 'motor', { size: 12, weight: 700, hue: 'violet' });
  f.text(20, 92, 'pesos, KV cache', { size: 11, serif: true, hue: 'ink-soft' });
  f.rect(px(0), 58, px(t1) - px(0), 40, { hue: 'violet' });
  f.text((px(0) + px(t1)) / 2, 83, `rollout ${t1.toFixed(1)} s`, { size: 11.5, anchor: 'middle', hue: 'violet' });
  f.rect(px(t4), 58, px(t5) - px(t4) + 2, 40, { hue: 'violet' });

  f.text(20, 144, 'entrenador', { size: 12, weight: 700, hue: 'blue' });
  f.text(20, 162, 'pesos, optimizador', { size: 11, serif: true, hue: 'ink-soft' });
  f.rect(px(t1), 128, px(t4) - px(t1), 40, { hue: 'blue' });
  f.text((px(t2) + px(t3)) / 2, 143, `entrenamiento ${(t3 - t2).toFixed(1)} s,`, { size: 11.5, anchor: 'middle', hue: 'blue' });
  f.text((px(t2) + px(t3)) / 2, 160, `con ${v('log_probs_time_s').toFixed(1)} s de log-probs`, { size: 11, anchor: 'middle', hue: 'blue' });

  f.line(px(t1), 50, px(t1), 176, { style: 'state', head: false, packet: false });
  f.line(px(t4), 50, px(t4), 176, { style: 'state', head: false, packet: false });
  f.text(px(t1) + 4, 196, `onload ${v('wake_up_time_s').toFixed(2)} s`, { size: 11, hue: 'amber' });
  f.text(px(t4) - 4, 196, `offload ${v('sleep_time_s').toFixed(2)} s`, { size: 11, anchor: 'end', hue: 'amber' });
  f.text(px(t4) - 4, 232, `luego la actualización ${v('update_weights_time_s').toFixed(2)} s`, { size: 11, anchor: 'end', hue: 'amber' });

  f.text(20, 262, 'Solo un lado sostiene la memoria de GPU a la vez.', { size: 12, serif: true });
  f.text(20, 284, 'Los traspasos temporizados toman unos 2 s de un paso de unos 2.5 minutos.', { size: 12, serif: true });
  f.text(20, 314, `Una mediana de ${untimed.toFixed(1)} s de cada paso no tiene temporizador, como la liberación del motor.`, { size: 11.5, serif: true, hue: 'ink-soft' });
});