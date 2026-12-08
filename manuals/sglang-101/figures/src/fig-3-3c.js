'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const runs = load(path.join(__dirname, '../../capture/gpu/summary/l4.json')).prefix;
const series = [
  { key: 'default', name: 'radix cache encendida', hue: 'green' },
  { key: 'no-radix-cache', name: '--disable-radix-cache', hue: 'rose' },
];

module.exports = figure('fig-3-3c', {
  height: 340,
  title: 'Mientras más largo el prompt compartido, más ahorra el árbol',
  desc: 'Tiempo mediano al primer token contra la longitud de un system prompt compartido en una NVIDIA L4 con Qwen3-8B, tres seeds por punto, en escala log. Con la radix cache la mediana se mantiene entre 349 y 479 ms. Sin ella la mediana crece de 379 ms sin prompt compartido a 14,706 ms con 4,096 tokens compartidos.',
}, f => {
  const c = chart(f, { x: 70, y: 64, w: 536, h: 222, xDomain: [0, 4096], yScale: 'log10', yDomain: [100, 30000], xTicks: [0, 1024, 2048, 3072, 4096], yTicks: [100, 300, 1000, 3000, 10000, 30000], xLabel: 'system prompt compartido, tokens', yLabel: 'TTFT mediano, ms (escala log)' });
  for (const s of series) {
    const points = runs[s.key].points;
    c.band(points.map(p => [p.x, p.median_ttft_ms.min]), points.map(p => [p.x, p.median_ttft_ms.max]), { hue: s.hue });
    c.series(points.map(p => [p.x, p.median_ttft_ms.median]), { hue: s.hue, name: s.key });
    const last = points[points.length - 1];
    c.note(last.x, last.median_ttft_ms.median, `${Math.round(last.median_ttft_ms.median).toLocaleString('en-US')} ms`, { dx: -8, dy: -10, anchor: 'end', hue: s.hue });
  }
  legend(f, series, 70, 22);
});