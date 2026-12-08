'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const runs = load(path.join(__dirname, '../../capture/gpu/summary/l4.json')).load;
const series = [
  { key: 'default', name: 'BF16, pool de 24,094 tokens', hue: 'plum' },
  { key: 'fp8', name: 'pesos y KV FP8, pool de 142,369 tokens', hue: 'green' },
];

module.exports = figure('fig-4-3c', {
  height: 340,
  title: 'En una tarjeta de 24 GB el pool BF16 se llena y el throughput deja de subir',
  desc: 'Throughput de salida contra concurrencia de 1 a 64 en una NVIDIA L4 con Qwen3-8B, tres seeds por punto con una banda del run más bajo al más alto. La línea BF16 sube a 270 tokens por segundo a 32 y cae a 251 a 64. La línea FP8 sigue subiendo hasta 736 a 64.',
}, f => {
  const c = chart(f, { x: 66, y: 64, w: 540, h: 222, xScale: 'log2', xDomain: [1, 64], yDomain: [0, 800], xTicks: [1, 2, 4, 8, 16, 32, 64], yTicks: [0, 200, 400, 600, 800], xLabel: 'concurrencia máxima', yLabel: 'tokens de salida por segundo' });
  for (const s of series) {
    const points = runs[s.key].points;
    c.band(points.map(p => [p.x, p.output_throughput.min]), points.map(p => [p.x, p.output_throughput.max]), { hue: s.hue });
    c.series(points.map(p => [p.x, p.output_throughput.median]), { hue: s.hue, name: s.key });
    const last = points[points.length - 1];
    c.note(last.x, last.output_throughput.median, String(Math.round(last.output_throughput.median)), { dx: -10, dy: -10, anchor: 'end', hue: s.hue });
  }
  legend(f, series, 66, 22);
});
