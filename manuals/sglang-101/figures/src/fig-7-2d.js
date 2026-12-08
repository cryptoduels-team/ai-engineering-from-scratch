'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const runs = load(path.join(__dirname, '../../capture/gpu/summary/miles-gb10.json'));
const steps = runs['plain-48'].rollouts;
const seed2 = runs['plain-48-s2'].rollouts;
const seed3 = runs['plain-48-s3'].rollouts;
const series = [
  { key: 'rollout/raw_reward_unfiltered', name: 'recompensa cruda', hue: 'green' },
  { key: 'rollout/truncated_ratio', name: 'proporción cortada a 1,024 tokens', hue: 'rose' },
];
const legendRows = [...series, { name: 'seeds 2 y 3', hue: 'green', dash: 'dashed' }];

module.exports = figure('fig-7-2d', {
  height: 330,
  title: 'Cuarenta y ocho pasos GRPO en un GB10',
  desc: 'Recompensa cruda y la proporción de muestras cortadas en el límite de 1,024 tokens para cada uno de 48 pasos GRPO plain de Miles con Qwen3-0.6B sobre GSM8K en una NVIDIA GB10 con la seed por defecto. La recompensa media de los primeros 8 pasos es 0.636 y de los últimos 8 es 0.758. La proporción cortada baja de una media de 0.33 a 0.08 en esos mismos pasos. Las líneas discontinuas muestran las recompensas crudas de los runs con seeds 2 y 3, que suben de medias de 0.653 a 0.736 y 0.614 a 0.766.',
}, f => {
  const c = chart(f, { x: 66, y: 62, w: 540, h: 206, xDomain: [0, 47], yDomain: [0, 1], xTicks: [0, 8, 16, 24, 32, 40, 47], yTicks: [0, 0.25, 0.5, 0.75, 1], xLabel: 'paso GRPO', yLabel: 'fracción' });
  for (const s of series) c.series(steps.map(step => [step.rollout, step[s.key]]), { hue: s.hue, name: s.name, r: 2.2 });
  c.series(seed2.map(step => [step.rollout, step['rollout/raw_reward_unfiltered']]), { hue: 'green', dash: 'dashed', name: 'raw reward seed 2' });
  c.series(seed3.map(step => [step.rollout, step['rollout/raw_reward_unfiltered']]), { hue: 'green', dash: 'dashed', name: 'raw reward seed 3' });
  legend(f, legendRows, 66, 22);
});
