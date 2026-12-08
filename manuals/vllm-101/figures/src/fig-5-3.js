'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const runs = load(path.join(__dirname, '../../capture/gpu/summary/l4.json')).load;
const series = [
  { key: 'vllm', name: 'vLLM 0.31.0', hue: 'blue' },
  { key: 'sglang', name: 'SGLang 0.5.22', hue: 'olive', dash: 'dashed' },
];

module.exports = figure('fig-5-3', {
  height: 330,
  title: 'En la L4 los dos motores escribieron los mismos tokens por segundo hasta 32 usuarios',
  desc: 'Tokens de salida por segundo contra usuarios al mismo tiempo en una NVIDIA L4 con Qwen3-8B, el mismo pool de KV de 24,096 tokens, tres seeds por punto. Las dos líneas quedan dentro del 3 por ciento hasta 32 usuarios. A 64 usuarios SGLang escribió 256.6 y vLLM 241.4 tokens por segundo.',
}, f => {
  const c = chart(f, { x: 66, y: 60, w: 540, h: 210, xScale: 'log2', xDomain: [1, 64], yDomain: [0, 300], xTicks: [1, 2, 4, 8, 16, 32, 64], yTicks: [0, 100, 200, 300], xLabel: 'usuarios al mismo tiempo', yLabel: 'tokens de salida por segundo' });
  for (const s of series) {
    const pts = runs[s.key].points;
    c.band(pts.map(p => [p.x, p.output_throughput.min]), pts.map(p => [p.x, p.output_throughput.max]), { hue: s.hue });
    c.series(pts.map(p => [p.x, p.output_throughput.median]), { hue: s.hue, dash: s.dash });
  }
  legend(f, series, 66, 22);
});