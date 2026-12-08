'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const run = load(path.join(__dirname, '../../capture/gpu/summary/miles-gb10-lab.json')).runs['plain-48'];
const m = run.median_unpaused;
const s = key => `${m[key].median.toFixed(1)} s`;
const diffs = run.per_step.map(p => p.train_time_s - p.log_probs_time_s).sort((a, b) => a - b);
const gradient = `${((diffs[diffs.length / 2 - 1] + diffs[diffs.length / 2]) / 2).toFixed(1)} s`;

module.exports = figure('fig-1-1', {
  height: 360,
  title: 'Un paso GRPO en una GPU',
  desc: `Seis etapas se repiten cada paso en un DGX Spark GB10 con Qwen3-0.6B. Los prompts van al motor SGLang, que escribe 256 respuestas en ${s('rollout_time_s')}. Una recompensa matemática puntúa cada respuesta. El entrenador FSDP calcula las log probabilities en ${s('log_probs_time_s')} y luego da el paso de gradiente en ${gradient}. Juntas forman la fase de entrenamiento de ${s('train_time_s')}. Una actualización de pesos de ${m.update_weights_time_s.median.toFixed(2)} s le entrega al motor los nuevos pesos. Medianas de ${m.step_time_s.steps} pasos de una corrida hecha antes de agregar el heat guard, así que ninguna pausa pudo ocurrir.`,
}, f => {
  const prompts = f.box({ x: 20, y: 36, w: 160, h: 64, hue: 'green', title: 'prompts de GSM8K', sub: ['32 prompts por paso'] });
  const engine = f.box({ x: 240, y: 36, w: 170, h: 64, hue: 'violet', title: 'motor SGLang', sub: ['sglang::scheduler', `256 respuestas, ${s('rollout_time_s')}`] });
  const reward = f.box({ x: 470, y: 36, w: 150, h: 64, hue: 'green', title: 'recompensa mat.', sub: ['1 o 0 por respuesta'] });
  const logp = f.box({ x: 470, y: 176, w: 150, h: 64, hue: 'blue', title: 'log probabilities', titleSize: 12, sub: ['FSDPTrainRayActor', s('log_probs_time_s')] });
  const train = f.box({ x: 240, y: 176, w: 170, h: 64, hue: 'blue', title: 'actualización GRPO', sub: ['Adam, un paso', gradient] });
  const sync = f.box({ x: 20, y: 176, w: 160, h: 64, hue: 'amber', title: 'update de pesos', titleSize: 11, sub: ['manejos GPU→copia GPU', `${m.update_weights_time_s.median.toFixed(2)} s`] });

  f.arrow([prompts.x + prompts.w, 68], [engine.x - 1, 68], { style: 'call' });
  f.step(210, 56, 1);
  f.arrow([engine.x + engine.w, 68], [reward.x - 1, 68], { style: 'model' });
  f.step(440, 56, 2);
  f.arrow([545, reward.y + reward.h], [545, logp.y - 1], { style: 'event' });
  f.step(563, 138, 3);
  f.arrow([logp.x, 208], [train.x + train.w + 1, 208], { style: 'model' });
  f.step(440, 196, 4);
  f.arrow([train.x, 208], [sync.x + sync.w + 1, 208], { style: 'write' });
  f.step(210, 196, 5);
  f.path(`M100 ${sync.y} V138 H325 V${engine.y + engine.h + 1}`, { style: 'state' });
  f.step(118, 126, 6);

  f.kicker(20, 290, `un paso, mediana de ${m.step_time_s.steps} pasos, corrida previa al heat guard`);
  f.text(20, 314, `${s('step_time_s')} en total. El entrenamiento consume más tiempo, y la actualización de pesos, menos.`, { size: 12, serif: true });
  f.text(20, 336, 'El motor y el entrenador se turnan sobre la misma memoria de GPU.', { size: 12, serif: true, hue: 'ink-soft' });
});