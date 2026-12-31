'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const runs = load(path.join(__dirname, '../../capture/gpu/summary/l4.json')).load;
const at = (key, field) => runs[key].points.find(p => p.x === 32)[field].median;

module.exports = figure('fig-2-5', {
  height: 330,
  title: 'Pesos FP8 a 32 usuarios con el clock fijado en 900 MHz',
  desc: 'Qwen3-8B en BF16 contra Qwen3-8B-FP8 en una NVIDIA L4 a 32 usuarios, clock SM fijado en 900 MHz, pool de KV fijado en 24,096 tokens, dos seeds. La salida fue de 208.8 tokens por segundo para BF16 y 284.7 para FP8. El tiempo mediano por token fue de 119.9 ms para BF16 y 83.8 ms para FP8.',
}, f => {
  f.text(66, 30, 'salida tok/s, más alto es mejor', { size: 12, hue: 'ink' });
  const a = chart(f, { x: 66, y: 50, w: 220, h: 210, yDomain: [0, 400], xDomain: [0, 1], yTicks: [0, 200, 400], yLabel: '' });
  a.bars([
    { name: 'BF16', value: at('vllm-lock-b', 'output_throughput'), hue: 'grey', label: at('vllm-lock-b', 'output_throughput').toFixed(1) },
    { name: 'FP8', value: at('vllm-lock-fp8', 'output_throughput'), hue: 'green', label: at('vllm-lock-fp8', 'output_throughput').toFixed(1) },
  ], { width: 60 });
  f.text(366, 30, 'ms por token, más bajo es mejor', { size: 12, hue: 'ink' });
  const b = chart(f, { x: 366, y: 50, w: 220, h: 210, yDomain: [0, 150], xDomain: [0, 1], yTicks: [0, 50, 100, 150], yLabel: '' });
  b.bars([
    { name: 'BF16', value: at('vllm-lock-b', 'median_tpot_ms'), hue: 'grey', label: at('vllm-lock-b', 'median_tpot_ms').toFixed(1) },
    { name: 'FP8', value: at('vllm-lock-fp8', 'median_tpot_ms'), hue: 'green', label: at('vllm-lock-fp8', 'median_tpot_ms').toFixed(1) },
  ], { width: 60 });
  f.text(66, 312, 'Ambas ejecuciones a 32 usuarios con el mismo pool de KV. Mediana de dos seeds.', { size: 11.5, serif: true, hue: 'ink-soft' });
});