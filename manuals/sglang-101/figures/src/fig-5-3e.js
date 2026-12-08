'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const runs = load(path.join(__dirname, '../../capture/gpu/summary/l4.json')).rate;
const series = [
  { key: 'sglang-h2h', metric: 'median_ttft_ms', name: 'SGLang median TTFT', hue: 'blue' },
  { key: 'vllm', metric: 'median_ttft_ms', name: 'vLLM median TTFT', hue: 'amber' },
  { key: 'sglang-h2h', metric: 'p99_tpot_ms', name: 'SGLang P99 TPOT', hue: 'blue', dash: 'dashed' },
  { key: 'vllm', metric: 'p99_tpot_ms', name: 'vLLM P99 TPOT', hue: 'amber', dash: 'dashed' },
];

module.exports = figure('fig-5-3e', {
  height: 370,
  title: 'La misma elección con una tasa de llegada fija',
  desc: 'Tiempo mediano al primer token y P99 tiempo por token de salida contra una tasa de llegada Poisson de 0.5 a 16 peticiones por segundo para SGLang 0.5.22 y vLLM 0.31.0 con Qwen3-8B en una NVIDIA L4, con KV pools de 24,094 y 24,096 tokens, 512 tokens de entrada y 128 de salida, y tres seeds por punto, en escala log. Hasta 2 peticiones por segundo las cuatro líneas quedan bajo 1,000 ms. Desde 4 peticiones por segundo las líneas del primer token suben a muchos segundos, vLLM más baja, y el P99 tiempo por token de vLLM sube por encima de la línea de SGLang, 187 contra 127 ms en 4.',
}, f => {
  const c = chart(f, { x: 70, y: 84, w: 536, h: 222, xScale: 'log2', xDomain: [0.5, 16], yScale: 'log10', yDomain: [50, 300000], xTicks: [0.5, 1, 2, 4, 8, 16], yTicks: [50, 100, 300, 1000, 10000, 100000], xLabel: 'tasa de petición ofrecida, peticiones por segundo (Poisson)', yLabel: 'ms (escala log)' });
  for (const s of series) {
    const points = runs[s.key].points;
    c.band(points.map(p => [p.x, p[s.metric].min]), points.map(p => [p.x, p[s.metric].max]), { hue: s.hue, opacity: 0.1 });
    c.series(points.map(p => [p.x, p[s.metric].median]), { hue: s.hue, dash: s.dash, name: `${s.key}-${s.metric}` });
  }
  legend(f, series.slice(0, 2), 70, 22);
  legend(f, series.slice(2), 70, 44);
});
