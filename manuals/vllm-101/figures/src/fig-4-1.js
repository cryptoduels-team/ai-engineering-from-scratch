'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const runs = load(path.join(__dirname, '../../capture/gpu/summary/l4.json')).load;
const out = (key, x) => runs[key].points.find(p => p.x === x).output_throughput.median;
const bar = (key, x, name, hue) => ({ name, value: out(key, x), hue, label: out(key, x).toFixed(1) });

module.exports = figure('fig-4-1', {
  height: 344,
  title: 'Salida de EAGLE3 a 1 y 32 usuarios con el clock fijado en 900 MHz',
  desc: 'Tokens de salida medianos por segundo en una NVIDIA L4 con Qwen3-8B y el clock SM fijado en 900 MHz, dos seeds por barra, 2026-10-22. Con un usuario, draft depth 1 dio 22.4, depth 3 dio 31.3 y depth 5 dio 31.7 tokens por segundo. El run sin especulación con un usuario no se muestra, porque su clock cayó a 210 MHz. A 32 usuarios, sin especulación dio 208.8, depth 1 dio 271.1, depth 3 dio 333.6 y depth 5 dio 289.5 tokens por segundo.',
}, f => {
  f.text(66, 30, '1 usuario, salida tok/s', { size: 12, hue: 'ink' });
  const a = chart(f, { x: 66, y: 50, w: 210, h: 210, yDomain: [0, 40], xDomain: [0, 1], yTicks: [0, 20, 40], yLabel: '' });
  a.bars([
    bar('vllm-lock-eagle3-k1', 1, 'k = 1', 'blue'),
    bar('vllm-lock-eagle3-k3', 1, 'k = 3', 'green'),
    bar('vllm-lock-eagle3-k5', 1, 'k = 5', 'violet'),
  ], { width: 40 });
  f.text(356, 30, '32 usuarios, salida tok/s', { size: 12, hue: 'ink' });
  const b = chart(f, { x: 356, y: 50, w: 250, h: 210, yDomain: [0, 400], xDomain: [0, 1], yTicks: [0, 200, 400], yLabel: '' });
  b.bars([
    bar('vllm-lock-b', 32, 'ninguna', 'grey'),
    bar('vllm-lock-eagle3-k1', 32, 'k = 1', 'blue'),
    bar('vllm-lock-eagle3-k3', 32, 'k = 3', 'green'),
    bar('vllm-lock-eagle3-k5', 32, 'k = 5', 'violet'),
  ], { width: 40 });
  f.text(66, 306, 'Más alto es mejor. k es el draft depth.', { size: 11.5, serif: true, hue: 'ink-soft' });
  f.text(66, 324, 'Se excluye el run de 1 usuario sin especulación: su clock cayó a 210 MHz.', { size: 11.5, serif: true, hue: 'ink-soft' });
});