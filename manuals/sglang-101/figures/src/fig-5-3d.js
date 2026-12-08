'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const runs = load(path.join(__dirname, '../../capture/gpu/summary/l4.json')).prefix;
const series = [
  { key: 'sglang-h2h', name: 'SGLang, radix cache', hue: 'blue' },
  { key: 'vllm', name: 'vLLM, prefix caching', hue: 'amber' },
  { key: 'no-radix-cache', name: 'SGLang, sin cache', hue: 'rose', dash: 'dashed' },
];

module.exports = figure('fig-5-3d', {
  height: 350,
  title: 'Dos caches de prefijo, un resultado',
  desc: 'Tiempo mediano al primer token contra la longitud del prompt compartido de 0 a 4,096 tokens para SGLang 0.5.22 con su radix cache, vLLM 0.31.0 con prefix caching y SGLang con la cache apagada, sirviendo Qwen3-8B en una NVIDIA L4 a 8 usuarios, tres seeds por punto, en escala log. Las dos líneas con cache se mantienen entre 354 y 488 ms en toda longitud. Sin la cache la mediana sube a 14,706 ms con 4,096 tokens compartidos.',
}, f => {
  const c = chart(f, { x: 70, y: 70, w: 536, h: 216, xDomain: [0, 4096], yScale: 'log10', yDomain: [200, 20000], xTicks: [0, 256, 1024, 2048, 4096], yTicks: [200, 500, 1000, 2000, 5000, 10000, 20000], xLabel: 'tokens de prompt compartido', yLabel: 'TTFT mediano, ms (escala log)' });
  for (const s of series) {
    const points = runs[s.key].points;
    c.band(points.map(p => [p.x, p.median_ttft_ms.min]), points.map(p => [p.x, p.median_ttft_ms.max]), { hue: s.hue, opacity: 0.1 });
    c.series(points.map(p => [p.x, p.median_ttft_ms.median]), { hue: s.hue, dash: s.dash, name: s.key });
  }
  legend(f, series, 70, 24);
});
