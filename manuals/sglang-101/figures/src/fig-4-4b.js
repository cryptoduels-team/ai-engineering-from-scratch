'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const runs = load(path.join(__dirname, '../../capture/gpu/summary/gb10.json')).load;
const ratio = runs.eagle3.points.map(p => [p.x, runs.default.points.find(q => q.x === p.x).median_tpot_ms.median / p.median_tpot_ms.median]);

module.exports = figure('fig-4-4b', {
  height: 350,
  title: 'En un modelo mixture-of-experts la ganancia de EAGLE-3 se sostiene al crecer el batch',
  desc: 'Aceleración del tiempo mediano por token de salida con EAGLE-3 sobre el por defecto BF16 para Qwen3-30B-A3B en un GB10. Es de 1.60 veces en concurrencia 1 y 1.56 en 2, alcanza 1.89 en 32 y queda en 1.84 en 64, mientras el accept length se mantiene cerca de 2.7 tokens por paso.',
}, f => {
  const c = chart(f, { x: 66, y: 56, w: 540, h: 220, xScale: 'log2', xDomain: [1, 64], yDomain: [0, 3], xTicks: [1, 2, 4, 8, 16, 32, 64], yTicks: [0, 1, 2, 3], xLabel: 'concurrencia máxima (cliente del benchmark)', yLabel: 'TPOT por defecto / TPOT de EAGLE-3', yFormat: v => `x${v}` });
  f.rule(c.px(1), c.py(1), c.px(64), c.py(1), { hue: 'rose', dash: 'dashed' });
  c.note(64, 1, 'sin ganancia', { dx: -4, dy: 16, anchor: 'end', hue: 'rose' });
  c.series(ratio, { hue: 'violet', name: 'aceleración' });
  for (const [x, y] of ratio) c.note(x, y, `x${y.toFixed(2)}`, { dx: x === 1 ? 6 : x === 64 ? -4 : 0, dy: 20, anchor: x === 1 ? 'start' : x === 64 ? 'end' : 'middle', hue: 'violet' });
  const acc = runs.eagle3.points.map(p => p.accept_length.median);
  f.text(66, 340, `accept length de ${Math.min(...acc).toFixed(2)} a ${Math.max(...acc).toFixed(2)} tokens por paso en toda concurrencia`, { size: 11, serif: true, hue: 'ink-soft' });
  legend(f, [{ name: 'aceleración de EAGLE-3', hue: 'violet' }], 66, 22);
});
