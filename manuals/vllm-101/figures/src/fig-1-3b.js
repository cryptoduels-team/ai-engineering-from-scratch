'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const pts = load(path.join(__dirname, '../../capture/gpu/summary/gb10.json')).load.vllm.points;

module.exports = figure('fig-1-3b', {
  height: 330,
  title: 'Más usuarios, más tokens en total, un stream más lento por usuario',
  desc: 'vLLM 0.31.0 en un DGX Spark con Qwen3-30B-A3B, tres seeds por punto. Izquierda: los tokens de salida por segundo para todos los usuarios suben de 29.5 con un usuario a 239.3 con 64 usuarios. Derecha: el tiempo mediano por token de salida para cada usuario sube de 32.3 ms a 243.8 ms.',
}, f => {
  const ticks = [1, 4, 16, 64];
  const left = chart(f, { x: 56, y: 60, w: 228, h: 196, xScale: 'log2', xDomain: [1, 64], yDomain: [0, 300], xTicks: ticks, yTicks: [0, 100, 200, 300], xLabel: 'usuarios al mismo tiempo', yLabel: 'tokens de salida por segundo' });
  left.band(pts.map(p => [p.x, p.output_throughput.min]), pts.map(p => [p.x, p.output_throughput.max]), { hue: 'plum' });
  left.series(pts.map(p => [p.x, p.output_throughput.median]), { hue: 'plum' });
  const right = chart(f, { x: 384, y: 60, w: 228, h: 196, xScale: 'log2', xDomain: [1, 64], yDomain: [0, 300], xTicks: ticks, yTicks: [0, 100, 200, 300], xLabel: 'usuarios al mismo tiempo', yLabel: 'ms medianos por token' });
  right.band(pts.map(p => [p.x, p.median_tpot_ms.min]), pts.map(p => [p.x, p.median_tpot_ms.max]), { hue: 'amber' });
  right.series(pts.map(p => [p.x, p.median_tpot_ms.median]), { hue: 'amber' });
  legend(f, [{ name: 'mediana de tres ejecuciones, banda del más bajo al más alto', hue: 'ink-soft' }], 56, 22);
});