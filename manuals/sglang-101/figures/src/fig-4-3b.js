'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const runs = load(path.join(__dirname, '../../capture/gpu/summary/gb10.json')).load;
const series = [
  { key: 'default', name: 'pesos BF16, KV BF16', hue: 'plum' },
  { key: 'fp8', name: 'pesos FP8, KV FP8', hue: 'green' },
];

module.exports = figure('fig-4-3b', {
  height: 340,
  title: 'FP8 mueve toda la curva de latencia y throughput, no un punto',
  desc: 'Cada punto es una concurrencia de 1 a 64 en un GB10 con Qwen3-30B-A3B, plotiado como throughput de salida contra tiempo mediano por token de salida. En cada concurrencia el punto FP8 queda a la derecha y más abajo: más tokens por segundo con menos tiempo por token.',
}, f => {
  const c = chart(f, { x: 66, y: 56, w: 540, h: 230, xDomain: [0, 500], yDomain: [0, 300], xTicks: [0, 100, 200, 300, 400, 500], yTicks: [0, 50, 100, 150, 200, 250, 300], xLabel: 'tokens de salida por segundo', yLabel: 'TPOT mediano, ms' });
  for (const s of series) {
    const points = runs[s.key].points;
    c.series(points.map(p => [p.output_throughput.median, p.median_tpot_ms.median]), { hue: s.hue, name: s.key });
    for (const p of points) if (p.x === 1 || p.x === 64) c.note(p.output_throughput.median, p.median_tpot_ms.median, `c${p.x}`, p.x === 1 ? { dx: -8, dy: 4, anchor: 'end', hue: s.hue } : { dx: 8, dy: s.key === 'fp8' ? 16 : -8, hue: s.hue });
  }
  legend(f, series, 66, 22);
});
