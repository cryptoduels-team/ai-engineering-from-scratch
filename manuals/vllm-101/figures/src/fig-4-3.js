'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const runs = load(path.join(__dirname, '../../capture/gpu/summary/l4.json')).load;
const series = [
  { key: 'vllm-b', name: 'por defecto, -O2', hue: 'violet' },
  { key: 'vllm-eager', name: '--enforce-eager', hue: 'rose', dash: 'dashed' },
];

module.exports = figure('fig-4-3', {
  height: 330,
  title: 'El modo eager costó 1.2 a 2.3 por ciento del tiempo por token en la L4',
  desc: 'Tiempo mediano por token de salida contra usuarios al mismo tiempo en una NVIDIA L4 con Qwen3-8B, tres seeds por punto, ambas ejecuciones el 2026-10-21. El modo eager es 1.2 a 2.3 por ciento más lento en toda concurrencia, por ejemplo 61.1 contra 60.4 ms con un usuario y 131.4 contra 129.2 ms con 64 usuarios.',
}, f => {
  const c = chart(f, { x: 66, y: 60, w: 540, h: 210, xScale: 'log2', xDomain: [1, 64], yDomain: [50, 140], xTicks: [1, 2, 4, 8, 16, 32, 64], yTicks: [50, 80, 110, 140], xLabel: 'usuarios al mismo tiempo', yLabel: 'ms medianos por token' });
  for (const s of series) {
    const pts = runs[s.key].points;
    c.band(pts.map(p => [p.x, p.median_tpot_ms.min]), pts.map(p => [p.x, p.median_tpot_ms.max]), { hue: s.hue });
    c.series(pts.map(p => [p.x, p.median_tpot_ms.median]), { hue: s.hue, dash: s.dash });
  }
  legend(f, series, 66, 22);
});