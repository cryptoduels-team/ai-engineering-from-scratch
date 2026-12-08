'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const runs = load(path.join(__dirname, '../../capture/gpu/summary/gb10.json')).load;
const series = [
  { key: 'default', name: 'BF16, 0.7', hue: 'plum' },
  { key: 'default-kv-max', name: 'BF16, 0.82', hue: 'plum', dash: 'dashed' },
  { key: 'fp8', name: 'FP8, 0.7', hue: 'green' },
  { key: 'fp8-kv-max', name: 'FP8, 0.82', hue: 'green', dash: 'dashed' },
];

module.exports = figure('fig-3-2c', {
  height: 340,
  title: 'Un pool más grande no compró nada cuando el pool nunca se llenó',
  desc: 'Throughput de salida contra concurrencia de 1 a 64 para Qwen3-30B-A3B en una NVIDIA GB10, tres seeds por punto, con --mem-fraction-static 0.7 y 0.82. El pool BF16 creció de 234,600 a 383,065 tokens y el FP8 de 1,084,458 a 1,378,545, y aun así cada par de líneas yace una sobre otra: 235 contra 239 tok/s para BF16 y 441 contra 443 para FP8 a 64.',
}, f => {
  const c = chart(f, { x: 66, y: 64, w: 540, h: 222, xScale: 'log2', xDomain: [1, 64], yDomain: [0, 500], xTicks: [1, 2, 4, 8, 16, 32, 64], yTicks: [0, 100, 200, 300, 400, 500], xLabel: 'concurrencia máxima', yLabel: 'tokens de salida por segundo' });
  for (const s of series) {
    const points = runs[s.key].points;
    c.series(points.map(p => [p.x, p.output_throughput.median]), { hue: s.hue, dash: s.dash, name: s.key, dots: !s.dash });
  }
  legend(f, series, 66, 22);
});