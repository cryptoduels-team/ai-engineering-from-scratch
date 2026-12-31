'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const pts = load(path.join(__dirname, '../../capture/gpu/summary/l4.json')).load['vllm-b'].points;

module.exports = figure('fig-5-1', {
  height: 330,
  title: 'El sweep encuentra la rodilla: la salida alcanza su pico a 32 usuarios en la L4',
  desc: 'Tokens de salida por segundo contra usuarios al mismo tiempo para vLLM 0.31.0 en una NVIDIA L4 con Qwen3-8B, tres seeds por punto. La salida sube de 13.5 con un usuario a 275.1 con 32 usuarios, y luego baja a 242.3 con 64 usuarios, donde las peticiones hacen cola por espacio de KV cache.',
}, f => {
  const c = chart(f, { x: 66, y: 60, w: 540, h: 210, xScale: 'log2', xDomain: [1, 64], yDomain: [0, 300], xTicks: [1, 2, 4, 8, 16, 32, 64], yTicks: [0, 100, 200, 300], xLabel: 'usuarios al mismo tiempo', yLabel: 'tokens de salida por segundo' });
  c.band(pts.map(p => [p.x, p.output_throughput.min]), pts.map(p => [p.x, p.output_throughput.max]), { hue: 'plum' });
  c.series(pts.map(p => [p.x, p.output_throughput.median]), { hue: 'plum' });
  c.note(32, 275.14, 'rodilla, 275', { dx: -8, dy: -10, anchor: 'end', hue: 'plum', serif: false });
  c.note(64, 242.32, '242', { dx: -4, dy: 18, anchor: 'end', hue: 'plum', serif: false });
  legend(f, [{ name: 'mediana de tres ejecuciones, banda del más bajo al más alto', hue: 'plum' }], 66, 22);
});