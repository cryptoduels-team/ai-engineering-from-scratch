'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const runs = load(path.join(__dirname, '../../capture/gpu/summary/l4.json')).waves;
const series = [
  { key: 'default', metric: 'median_ttft_ms', name: 'TTFT mediano BF16', hue: 'plum' },
  { key: 'fp8', metric: 'median_ttft_ms', name: 'TTFT mediano FP8', hue: 'green' },
  { key: 'default', metric: 'p99_itl_ms', name: 'BF16 P99 ITL', hue: 'plum', dash: 'dashed' },
  { key: 'fp8', metric: 'p99_itl_ms', name: 'FP8 P99 ITL', hue: 'green', dash: 'dashed' },
];

module.exports = figure('fig-5-1h', {
  height: 360,
  title: 'Longitudes fijas cambian un primer token lento por un decode suave',
  desc: 'Tiempo mediano al primer token y latencia P99 inter-token contra --random-range-ratio en una NVIDIA L4 con Qwen3-8B, tope de 16 y 64 prompts, tres seeds por punto, en escala log. Con ratio 1.0 cada petición tiene 512 tokens de entrada y 128 de salida, y el TTFT mediano es de 1,996 ms para BF16 y 1,526 ms para FP8, mientras el P99 ITL es de 82 y 55 ms. Con ratio 0.0 las longitudes varían, el TTFT mediano es de 291 y 129 ms, y el P99 ITL es de 300 y 95 ms.',
}, f => {
  const c = chart(f, { x: 70, y: 84, w: 536, h: 210, xDomain: [0, 1], yScale: 'log10', yDomain: [30, 3000], xTicks: [0, 0.5, 1], yTicks: [30, 100, 300, 1000, 3000], xLabel: '--random-range-ratio (1.0 = toda petición con la misma longitud)', yLabel: 'ms (escala log)' });
  for (const s of series) {
    const points = runs[s.key].points;
    c.band(points.map(p => [p.x, p[s.metric].min]), points.map(p => [p.x, p[s.metric].max]), { hue: s.hue, opacity: 0.1 });
    c.series(points.map(p => [p.x, p[s.metric].median]), { hue: s.hue, dash: s.dash, name: `${s.key}-${s.metric}` });
  }
  legend(f, series.slice(0, 2), 70, 22);
  legend(f, series.slice(2), 70, 44);
});
