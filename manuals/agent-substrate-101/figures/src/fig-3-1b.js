'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, load } = require('../../../_shared/chart.js');

const runs = load(path.join(__dirname, '../../capture/lab/summary/resume-x86.json'));
const first = runs.new_actor_first_call.points;
const later = runs.node_local.points;
const last = first[first.length - 1];
const mid = first.find(p => p.x === 500);
const small = first.find(p => p.x === 200);
const lastLater = later[later.length - 1];
const two = value => (Math.round(value * 100) / 100).toFixed(2);
const medians = points => points.map(p => `${two(p.seconds.median)} s a ${p.x} MiB`).join(', ');
const sorted = p => p.runs.slice().sort((a, b) => a - b).map(two).join(', ');

module.exports = figure('fig-3-1b', {
  height: 352,
  title: 'La primera llamada de un actor nuevo contra la memoria de su template',
  desc: `Segundos de la primera petición a un actor nuevo, que restaura el golden snapshot, contra los MiB de memoria que retiene el template, en el guest servidor x86. Cada uno de los 25 actores nuevos es un punto, cinco por cada tamaño, y una línea une las medianas: ${medians(first)}. Las cinco primeras llamadas a 500 MiB tomaron ${sorted(mid)} segundos, y las cinco a 1000 MiB tomaron ${sorted(last)} segundos. Una segunda línea muestra la mediana de diez resumes posteriores de un actor desde su propio snapshot en el node, que llega a ${two(lastLater.seconds.median)} s a 1000 MiB.`,
}, f => {
  const c = chart(f, { x: 46, y: 40, w: 440, h: 270, xDomain: [0, 1000], yDomain: [0, 14], xTicks: [0, 50, 200, 500, 1000], yTicks: [0, 2, 4, 6, 8, 10, 12, 14], xFormat: v => String(v), xLabel: 'memoria que retiene el template, MiB', yLabel: 'segundos de petición a respuesta, en el cliente' });
  c.series(later.map(p => [p.x, p.seconds.median]), { hue: 'violet', name: 'resume posterior', dots: false });
  c.series(first.map(p => [p.x, p.seconds.median]), { hue: 'teal', name: 'primera llamada', dots: false });
  for (const p of first) {
    const x = c.px(p.x) + (p.x === 0 ? 5 : 0);
    f.rule(x, c.py(p.seconds.max), x, c.py(p.seconds.min), { hue: 'teal', opacity: 0.45 });
    for (const v of p.runs) f.dot(x, c.py(v), { hue: 'teal', r: 2.4 });
  }

  const lx = c.px(1000) + 14;
  f.text(lx, c.py(last.seconds.max) + 4, `${two(last.seconds.max)} s más lento`, { size: 11, serif: true, hue: 'teal' });
  f.text(lx, c.py(last.seconds.median) + 4, 'primera llamada', { size: 11.5, weight: 700, hue: 'teal' });
  f.text(lx, c.py(last.seconds.median) + 19, `${two(last.seconds.median)} s mediana de ${last.seconds.n}`, { size: 11, serif: true, hue: 'ink-soft' });
  f.text(lx, c.py(last.seconds.min) + 4, `${two(last.seconds.min)} s más rápido`, { size: 11, serif: true, hue: 'teal' });
  f.text(lx, c.py(lastLater.seconds.median) + 8, 'resume posterior', { size: 11.5, weight: 700, hue: 'violet' });
  f.text(lx, c.py(lastLater.seconds.median) + 23, `${two(lastLater.seconds.median)} s mediana de ${lastLater.seconds.n}`, { size: 11, serif: true, hue: 'ink-soft' });

  f.text(c.px(500), c.py(10) + 16, 'cinco actores nuevos a 500 MiB:', { size: 11, serif: true, hue: 'ink-soft', anchor: 'middle' });
  f.text(c.px(500), c.py(10) + 30, `${sorted(mid)} s`, { size: 11, serif: true, hue: 'teal', anchor: 'middle' });
  f.leader([c.px(110), c.py(6) + 36], [c.px(200), c.py(small.seconds.median)], { hue: 'teal' });
  f.text(c.px(20), c.py(6) + 16, 'hasta 200 MiB la primera llamada', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(c.px(20), c.py(6) + 30, `queda bajo ${Math.ceil(small.seconds.max * 10) / 10} s`, { size: 11, serif: true, hue: 'ink-soft' });

  f.dot(c.px(20) + 3, c.py(13) - 4, { hue: 'teal', r: 2.4 });
  f.text(c.px(20) + 12, c.py(13), 'la primera llamada de un actor nuevo', { size: 11, serif: true, hue: 'ink-soft' });
  f.rule(c.px(20), c.py(13) + 10, c.px(20) + 18, c.py(13) + 10, { hue: 'ink-soft', width: 1.8 });
  f.text(c.px(20) + 24, c.py(13) + 14, 'mediana de un tamaño', { size: 11, serif: true, hue: 'ink-soft' });
});
