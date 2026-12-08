'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const runs = load(path.join(__dirname, '../../capture/gpu/summary/gb10.json')).mixed;
const at = (key, field) => runs[key].points.find(p => p.x === 0.5)[field].median;
const bar = (key, field, name, hue) => ({ name, value: at(key, field), hue, label: Math.round(at(key, field)).toLocaleString('en-US') });

module.exports = figure('fig-3-3', {
  height: 330,
  title: 'Un presupuesto de tokens más grande a 0.5 peticiones por segundo en el DGX Spark',
  desc: 'vLLM con Qwen3-30B-A3B en una NVIDIA GB10, prompts de 1,024 a 4,096 tokens, 64 a 256 tokens de salida, 0.5 peticiones por segundo, tres seeds. Con un presupuesto de 2,048 tokens, el primer token mediano tomó 1,145 ms y el P99 ITL fue 574 ms. Con 16,384 tokens, el primer token tomó 906 ms y el P99 ITL fue 798 ms.',
}, f => {
  f.text(66, 30, 'primer token mediano, ms', { size: 12, hue: 'ink' });
  const a = chart(f, { x: 66, y: 50, w: 220, h: 210, yDomain: [0, 1500], xDomain: [0, 1], yTicks: [0, 750, 1500], yFormat: v => v.toLocaleString('en-US'), yLabel: '' });
  a.bars([bar('vllm-mnbt-2048', 'median_ttft_ms', '2,048', 'grey'), bar('vllm-mnbt-16384', 'median_ttft_ms', '16,384', 'blue')], { width: 60 });
  f.text(366, 30, 'P99 ITL, ms', { size: 12, hue: 'ink' });
  const b = chart(f, { x: 366, y: 50, w: 220, h: 210, yDomain: [0, 1000], xDomain: [0, 1], yTicks: [0, 500, 1000], yFormat: v => v.toLocaleString('en-US'), yLabel: '' });
  b.bars([bar('vllm-mnbt-2048', 'p99_itl_ms', '2,048', 'grey'), bar('vllm-mnbt-16384', 'p99_itl_ms', '16,384', 'blue')], { width: 60 });
  f.text(66, 312, 'Más bajo es mejor en ambas. Las barras están etiquetadas por --max-num-batched-tokens.', { size: 11.5, serif: true, hue: 'ink-soft' });
});