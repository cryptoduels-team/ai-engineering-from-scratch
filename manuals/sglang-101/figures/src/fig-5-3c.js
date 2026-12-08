'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const runs = load(path.join(__dirname, '../../capture/gpu/summary/l4.json')).load;
const series = [
  { key: 'sglang-h2h', metric: 'median_ttft_ms', name: 'SGLang median TTFT', hue: 'blue' },
  { key: 'vllm', metric: 'median_ttft_ms', name: 'vLLM median TTFT', hue: 'amber' },
  { key: 'sglang-h2h', metric: 'p99_itl_ms', name: 'SGLang P99 ITL', hue: 'blue', dash: 'dashed' },
  { key: 'vllm', metric: 'p99_itl_ms', name: 'vLLM P99 ITL', hue: 'amber', dash: 'dashed' },
];

module.exports = figure('fig-5-3c', {
  height: 370,
  title: 'Mismo throughput, dos elecciones distintas con el pool lleno',
  desc: 'Tiempo mediano al primer token y latencia P99 inter-token contra concurrencia de 1 a 64 para SGLang 0.5.22 y vLLM 0.31.0 con Qwen3-8B en una NVIDIA L4, con KV pools de 24,094 y 24,096 tokens y tres seeds por punto, en escala log. Hasta 16 las líneas inter-token van juntas y SGLang da el primer token antes. En 32 y 64 vLLM da el primer token antes, 1,813 contra 2,871 ms y 10,953 contra 18,356 ms, mientras su latencia P99 inter-token sube a 619 y 1,363 ms contra 102 y 114 ms de SGLang.',
}, f => {
  const c = chart(f, { x: 70, y: 84, w: 536, h: 222, xScale: 'log2', xDomain: [1, 64], yScale: 'log10', yDomain: [50, 30000], xTicks: [1, 2, 4, 8, 16, 32, 64], yTicks: [50, 100, 300, 1000, 3000, 10000, 30000], xLabel: 'concurrencia máxima', yLabel: 'ms (escala log)' });
  for (const s of series) {
    const points = runs[s.key].points;
    c.band(points.map(p => [p.x, p[s.metric].min]), points.map(p => [p.x, p[s.metric].max]), { hue: s.hue, opacity: 0.1 });
    c.series(points.map(p => [p.x, p[s.metric].median]), { hue: s.hue, dash: s.dash, name: `${s.key}-${s.metric}` });
  }
  legend(f, series.slice(0, 2), 70, 22);
  legend(f, series.slice(2), 70, 44);
});
