'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const runs = load(path.join(__dirname, '../../capture/gpu/summary/gb10.json')).load;
const series = [
  { key: 'vllm', name: 'vLLM 0.31.0', hue: 'blue' },
  { key: 'sglang', name: 'SGLang 0.5.22', hue: 'olive', dash: 'dashed' },
];

module.exports = figure('fig-5-3b', {
  height: 330,
  title: 'En el GB10 la peor brecha de tokens de vLLM se duplicó desde 32 usuarios',
  desc: 'Latencia inter-token del percentil 99 contra usuarios al mismo tiempo en un DGX Spark con Qwen3-30B-A3B, tres seeds por punto. Los motores empatan hasta 8 usuarios. A 32 usuarios vLLM muestra 478 ms y SGLang 220 ms, y a 64 usuarios 528 ms y 271 ms.',
}, f => {
  const c = chart(f, { x: 66, y: 60, w: 540, h: 210, xScale: 'log2', xDomain: [1, 64], yDomain: [0, 600], xTicks: [1, 2, 4, 8, 16, 32, 64], yTicks: [0, 200, 400, 600], xLabel: 'usuarios al mismo tiempo', yLabel: 'latencia P99 inter-token, ms' });
  for (const s of series) {
    const pts = runs[s.key].points;
    c.band(pts.map(p => [p.x, p.p99_itl_ms.min]), pts.map(p => [p.x, p.p99_itl_ms.max]), { hue: s.hue });
    c.series(pts.map(p => [p.x, p.p99_itl_ms.median]), { hue: s.hue, dash: s.dash });
  }
  c.note(32, 477.92, '478', { dx: -8, dy: -8, anchor: 'end', hue: 'blue', serif: false });
  c.note(32, 219.54, '220', { dx: 8, dy: 16, hue: 'olive', serif: false });
  legend(f, series, 66, 22);
});