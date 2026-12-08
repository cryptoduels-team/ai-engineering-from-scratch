'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const summary = load(path.join(__dirname, '../../capture/gpu/summary/l4.json'));
const runs = summary.rate;
const series = [
  { key: 'fp8', name: 'FP8', hue: 'green' },
  { key: 'default', name: 'BF16', hue: 'plum' },
];

module.exports = figure('fig-5-1g', {
  height: 350,
  title: 'El mismo open loop en una L4 de 24 GB',
  desc: 'Llegadas Poisson de 0.5 a 16 peticiones por segundo en una L4 con Qwen3-8B. Las líneas discontinuas muestran peticiones completadas por segundo, y las sólidas muestran las peticiones que cumplieron un primer token bajo 1 segundo y un tiempo medio por token bajo 100 milisegundos. FP8 sirve 3.18 peticiones por segundo dentro del objetivo con 4 ofrecidas. BF16 alcanza 0.96 dentro del objetivo con 1 ofrecida, y completa menos peticiones a medida que la tasa ofrecida sube pasar 4.',
}, f => {
  const c = chart(f, { x: 66, y: 56, w: 540, h: 230, xScale: 'log2', yScale: 'linear', xDomain: [0.5, 16], yDomain: [0, 6], xTicks: [0.5, 1, 2, 4, 8, 16], yTicks: [0, 2, 4, 6], xLabel: 'tasa de petición ofrecida, peticiones por segundo (Poisson)', yLabel: 'peticiones por segundo' });
  for (const s of series) {
    const points = runs[s.key].points;
    c.series(points.map(p => [p.x, p.request_throughput.median]), { hue: s.hue, dash: 'dashed', name: `${s.key}-served` });
    c.band(points.map(p => [p.x, p.goodput_rps.min]), points.map(p => [p.x, p.goodput_rps.max]), { hue: s.hue });
    c.series(points.map(p => [p.x, p.goodput_rps.median]), { hue: s.hue, name: `${s.key}-good` });
  }
  const at = (key, x) => runs[key].points.find(p => p.x === x);
  c.note(16, at('fp8', 16).request_throughput.median, `${at('fp8', 16).request_throughput.median.toFixed(2)} servidas`, { dx: -8, dy: 18, anchor: 'end', hue: 'green' });
  c.note(16, at('default', 16).request_throughput.median, `${at('default', 16).request_throughput.median.toFixed(2)} served`, { dx: -8, dy: 18, anchor: 'end', hue: 'plum' });
  f.text(c.px(0.5) + 10, c.py(4.6), `FP8 con 4 ofrecidas: ${at('fp8', 4).goodput_rps.median.toFixed(2)} dentro del objetivo`, { size: 11, serif: true, hue: 'green' });
  legend(f, [{ name: 'FP8', hue: 'green' }, { name: 'BF16', hue: 'plum' }, { name: 'servidas (discontinua)', hue: 'ink-soft', dash: 'dashed' }, { name: 'dentro del objetivo (sólida)', hue: 'ink-soft' }], 66, 22);
  f.text(66, 340, `objetivo: primer token bajo ${summary.slo.ttft_ms} ms y tiempo medio por token bajo ${summary.slo.tpot_ms} ms, por petición`, { size: 11, serif: true, hue: 'ink-soft' });
});
