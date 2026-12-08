'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const runs = load(path.join(__dirname, '../../capture/gpu/summary/l4.json'))['working-set'];
const series = [
  { key: 'default', name: 'solo pool de GPU', hue: 'rose' },
  { key: 'hicache', name: 'HiCache, pool de host de 96,377 tokens', hue: 'green' },
];

module.exports = figure('fig-3-5c', {
  height: 340,
  title: 'HiCache sostuvo los prompts que el pool de GPU expulsó',
  desc: 'Tiempo mediano al primer token contra el número de system prompts distintos de 2,048 tokens en una NVIDIA L4 con Qwen3-8B, tres seeds por punto, en escala log. El pool de GPU sostiene 24,094 tokens. Con 4 prompts ambos servidores toman unos 360 ms. Con 16 y 32 prompts el por defecto toma 3,259 y 5,449 ms y HiCache 553 y 817 ms. Con 64 prompts, más de lo que sostienen juntos el pool de GPU y el del host, el por defecto toma 6,821 ms y HiCache 3,610 ms.',
}, f => {
  const c = chart(f, { x: 70, y: 64, w: 536, h: 222, xScale: 'log2', xDomain: [4, 64], yScale: 'log10', yDomain: [100, 10000], xTicks: [4, 8, 16, 32, 64], yTicks: [100, 300, 1000, 3000, 10000], xLabel: 'system prompts distintos de 2,048 tokens', yLabel: 'TTFT mediano, ms (escala log)' });
  for (const s of series) {
    const points = runs[s.key].points;
    c.band(points.map(p => [p.x, p.median_ttft_ms.min]), points.map(p => [p.x, p.median_ttft_ms.max]), { hue: s.hue });
    c.series(points.map(p => [p.x, p.median_ttft_ms.median]), { hue: s.hue, name: s.key });
  }
  legend(f, series, 70, 22);
});