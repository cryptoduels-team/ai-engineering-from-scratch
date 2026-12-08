'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const prefix = load(path.join(__dirname, '../../capture/gpu/summary/l4.json')).prefix;
const series = [
  { key: 'vllm', name: 'prefix cache encendida, el por defecto', hue: 'green' },
  { key: 'vllm-no-prefix-cache', name: 'prefix cache apagada', hue: 'rose' },
];

module.exports = figure('fig-3-2b', {
  height: 340,
  title: 'Con la cache encendida, el primer token queda cerca de 400 ms en toda longitud compartida',
  desc: 'Tiempo mediano al primer token contra la longitud del system prompt compartido, en una NVIDIA L4 con Qwen3-8B, 8 usuarios, tres seeds, escala log. Con la cache encendida, se mantiene entre 375 y 488 ms. Apagada, crece a 1,213 ms con 1,024 tokens y 13,353 ms con 4,096 tokens, donde el clock de la GPU también cayó.',
}, f => {
  const c = chart(f, { x: 70, y: 64, w: 536, h: 216, xDomain: [0, 4096], yScale: 'log10', yDomain: [300, 20000], xTicks: [0, 1024, 2048, 3072, 4096], xFormat: v => v.toLocaleString('en-US'), yTicks: [300, 1000, 3000, 10000], xLabel: 'system prompt compartido, tokens', yLabel: 'TTFT mediano, ms (escala log)' });
  for (const s of series) {
    const pts = prefix[s.key].points;
    c.band(pts.map(p => [p.x, p.median_ttft_ms.min]), pts.map(p => [p.x, p.median_ttft_ms.max]), { hue: s.hue });
    c.series(pts.map(p => [p.x, p.median_ttft_ms.median]), { hue: s.hue });
  }
  c.note(4096, 13353, '13,353', { dx: -6, dy: -8, anchor: 'end', hue: 'rose' });
  c.note(1024, 1213, '1,213', { dx: 10, dy: 4, hue: 'rose', knock: true });
  legend(f, series, 70, 22);
});