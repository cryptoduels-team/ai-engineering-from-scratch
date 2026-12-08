'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const hot = load(path.join(__dirname, '../../capture/gpu/summary/l4-throttled.json')).load.default.points;
const cool = load(path.join(__dirname, '../../capture/gpu/summary/l4.json')).load.default.points;

module.exports = figure('fig-5-1f', {
  height: 340,
  title: 'El mismo servidor en la misma L4, medido en caliente y con cool-down',
  desc: 'Throughput de salida de Qwen3-8B en una NVIDIA L4 contra concurrencia, en dos sweeps con el mismo comando. El primer sweep corrió con la tarjeta cerca de 87 C y sin telemetría. El segundo esperó 72 C antes de cada run y registró el clock. El sweep enfriado está más alto en cada punto, hasta 39 por ciento en concurrencia 32, y cae en 64 cuando el pool de KV está lleno.',
}, f => {
  const c = chart(f, { x: 66, y: 56, w: 540, h: 230, xScale: 'log2', xDomain: [1, 64], yDomain: [0, 300], xTicks: [1, 2, 4, 8, 16, 32, 64], yTicks: [0, 100, 200, 300], xLabel: 'concurrencia máxima (cliente del benchmark)', yLabel: 'tokens de salida por segundo' });
  c.band(cool.map(p => [p.x, p.output_throughput.min]), cool.map(p => [p.x, p.output_throughput.max]), { hue: 'blue' });
  c.series(cool.map(p => [p.x, p.output_throughput.median]), { hue: 'blue', name: 'enfriado' });
  c.band(hot.map(p => [p.x, p.output_throughput.min]), hot.map(p => [p.x, p.output_throughput.max]), { hue: 'rose' });
  c.series(hot.map(p => [p.x, p.output_throughput.median]), { hue: 'rose', dash: 'dashed', name: 'caliente' });
  const at = (points, x) => points.find(p => p.x === x).output_throughput.median;
  c.note(32, at(cool, 32), String(Math.round(at(cool, 32))), { dx: 0, dy: -12, anchor: 'middle', hue: 'blue' });
  c.note(32, at(hot, 32), String(Math.round(at(hot, 32))), { dx: 0, dy: 20, anchor: 'middle', hue: 'rose' });
  legend(f, [{ name: 'cool-down a 72 C, clock registrado', hue: 'blue' }, { name: 'caliente, sin telemetría', hue: 'rose', dash: 'dashed' }], 66, 22);
});
