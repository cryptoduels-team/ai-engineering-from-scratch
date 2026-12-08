'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const runs = load(path.join(__dirname, '../../capture/gpu/summary/l4.json')).load;
const series = [
  { key: 'default', name: 'una L4, pool de 24,094 tokens', hue: 'plum' },
  { key: 'dp2', name: '--dp-size 2, pools de 24,094 y 2,925', hue: 'rose' },
];

module.exports = figure('fig-6-1c', {
  height: 340,
  title: 'Dos copias del modelo sirvieron menos que una',
  desc: 'Throughput de salida contra concurrencia de 1 a 64 para Qwen3-8B, tres seeds por punto con una banda del run más bajo al más alto. Una L4 sube a 270 tokens por segundo a 32 y 251 a 64. Con --dp-size 2 en dos L4, donde la segunda tarjeta estaba compartida, la línea alcanza su pico de 64 tokens por segundo a 8 y cae a 42 a 64.',
}, f => {
  const c = chart(f, { x: 66, y: 64, w: 540, h: 222, xScale: 'log2', xDomain: [1, 64], yDomain: [0, 300], xTicks: [1, 2, 4, 8, 16, 32, 64], yTicks: [0, 100, 200, 300], xLabel: 'concurrencia máxima', yLabel: 'tokens de salida por segundo' });
  for (const s of series) {
    const points = runs[s.key].points;
    c.band(points.map(p => [p.x, p.output_throughput.min]), points.map(p => [p.x, p.output_throughput.max]), { hue: s.hue });
    c.series(points.map(p => [p.x, p.output_throughput.median]), { hue: s.hue, name: s.key });
    const last = points[points.length - 1];
    c.note(last.x, last.output_throughput.median, String(Math.round(last.output_throughput.median)), { dx: -10, dy: -10, anchor: 'end', hue: s.hue });
  }
  legend(f, series, 66, 22);
});
