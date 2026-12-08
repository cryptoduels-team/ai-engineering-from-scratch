'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const runs = load(path.join(__dirname, '../../capture/gpu/summary/l4.json')).load;
const series = [
  { key: 'vllm-b', name: 'por defecto', hue: 'violet' },
  { key: 'vllm-seqs-16', name: '--max-num-seqs 16', hue: 'rose', dash: 'dashed' },
];

module.exports = figure('fig-3-1', {
  height: 340,
  title: 'Un tope de 16 secuencias contra el por defecto al crecer los usuarios',
  desc: 'Tokens de salida por segundo y tiempo mediano al primer token contra usuarios al mismo tiempo, en una NVIDIA L4 con Qwen3-8B, tres seeds por punto, 2026-10-21. Las dos configs coinciden hasta 16 usuarios. A 32 usuarios, el por defecto dio 275.1 tokens por segundo con un primer token en 1.8 s, y el tope de 16 dio 171.8 tokens por segundo con un primer token en 12.3 s.',
}, f => {
  legend(f, series, 66, 22);
  const a = chart(f, { x: 66, y: 60, w: 230, h: 200, xScale: 'log2', xDomain: [1, 64], yDomain: [0, 300], xTicks: [1, 4, 16, 64], yTicks: [0, 100, 200, 300], xLabel: 'usuarios', yLabel: 'salida tok/s' });
  const b = chart(f, { x: 376, y: 60, w: 230, h: 200, xScale: 'log2', xDomain: [1, 64], yScale: 'log10', yDomain: [0.1, 100], xTicks: [1, 4, 16, 64], yTicks: [0.1, 1, 10, 100], xLabel: 'usuarios', yLabel: 'primer token mediano, s' });
  for (const s of series) {
    const pts = runs[s.key].points;
    a.band(pts.map(p => [p.x, p.output_throughput.min]), pts.map(p => [p.x, p.output_throughput.max]), { hue: s.hue });
    a.series(pts.map(p => [p.x, p.output_throughput.median]), { hue: s.hue, dash: s.dash });
    b.series(pts.map(p => [p.x, p.median_ttft_ms.median / 1000]), { hue: s.hue, dash: s.dash });
  }
});