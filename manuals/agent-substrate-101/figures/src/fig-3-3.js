'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, load } = require('../../../_shared/chart.js');

const runs = load(path.join(__dirname, '../../capture/lab/summary/resume-x86.json'));
const node = runs.node_local.points;
const store = runs.object_store.points;
const at = (points, x) => points.find(p => p.x === x);
const slope = points => (at(points, 1000).seconds.median - at(points, 0).seconds.median);
const nodeLast = at(node, 1000);
const storeLast = at(store, 1000);
const outlier = Math.max(...nodeLast.runs);
const outlierIndex = nodeLast.runs.indexOf(outlier) + 1;
const ordinals = ['', 'primera', 'segunda', 'tercera', 'cuarta', 'quinta', 'sexta', 'séptima', 'octava', 'novena', 'décima'];
const ordinal = ordinals[outlierIndex];
const total = [...node, ...store].reduce((sum, p) => sum + p.runs.length, 0);
const two = value => (Math.round(value * 100) / 100).toFixed(2);
const medians = points => points.map(p => `${two(p.seconds.median)} s a ${p.x} MiB`).join(', ');

module.exports = figure('fig-3-3', {
  height: 352,
  title: 'Tiempo de resume contra la memoria que retiene un actor',
  desc: `Segundos de una petición a un actor suspendido contra los MiB de memoria aleatoria que retiene, en el guest servidor x86 con gVisor. Cada uno de los ${total} resumes es un punto pequeño, y una línea une las medianas. Desde el snapshot en el node la mediana es ${medians(node)}, con diez resumes para cada tamaño. Un resume a 1000 MiB tomó ${two(outlier)} s y los otros nueve tomaron como máximo ${two(Math.max(...nodeLast.runs.filter(v => v !== outlier)))} s. Desde el object store en el mismo cluster la mediana es ${medians(store)}, con cinco resumes para cada tamaño. Una línea discontinua marca 0.5 s, que el camino del node pasa por encima de 200 MiB y el del object store por encima de 50 MiB.`,
}, f => {
  const c = chart(f, { x: 46, y: 40, w: 440, h: 270, xDomain: [0, 1000], yDomain: [0, 6], xTicks: [0, 50, 200, 500, 1000], yTicks: [0, 1, 2, 3, 4, 5, 6], xFormat: v => String(v), xLabel: 'memoria que retiene el actor, MiB', yLabel: 'segundos de petición a respuesta, en el cliente' });
  const strip = (points, hue, dx) => {
    for (const p of points) {
      const x = c.px(p.x) + (p.x === 0 ? dx + 6 : dx);
      f.rule(x, c.py(p.seconds.max), x, c.py(p.seconds.min), { hue, opacity: 0.45 });
      for (const v of p.runs) f.dot(x, c.py(v), { hue, r: 1.9 });
    }
  };

  f.rule(c.px(0), c.py(0.5), c.px(1000), c.py(0.5), { hue: 'ink-soft', dash: 'dashed' });
  c.series(store.map(p => [p.x, p.seconds.median]), { hue: 'teal', name: 'object store', dots: false });
  c.series(node.map(p => [p.x, p.seconds.median]), { hue: 'violet', name: 'node', dots: false });
  strip(store, 'teal', 4);
  strip(node, 'violet', -4);

  f.text(c.px(1000) + 14, c.py(storeLast.seconds.median) + 4, 'object store', { size: 11.5, weight: 700, hue: 'teal' });
  f.text(c.px(1000) + 14, c.py(storeLast.seconds.median) + 19, `${two(storeLast.seconds.median)} s mediana de ${storeLast.seconds.n}`, { size: 11, serif: true, hue: 'ink-soft' });
  f.text(c.px(1000) + 14, c.py(nodeLast.seconds.median) + 4, 'node', { size: 11.5, weight: 700, hue: 'violet' });
  f.text(c.px(1000) + 14, c.py(nodeLast.seconds.median) + 19, `${two(nodeLast.seconds.median)} s mediana de ${nodeLast.seconds.n}`, { size: 11, serif: true, hue: 'ink-soft' });

  f.text(c.px(1000) - 14, c.py(outlier) - 6, `${two(outlier)} s, la ${ordinal} de ${nodeLast.seconds.n} desde el node`, { size: 11, serif: true, hue: 'violet', anchor: 'end' });

  f.text(c.px(660), c.py(2.5) + 4, `unos ${Math.round(slope(store))} ms por MiB`, { size: 11, serif: true, hue: 'teal' });
  f.text(c.px(700), c.py(0.75) + 4, `unos ${Math.round(slope(node))} ms por MiB`, { size: 11, serif: true, hue: 'violet' });

  f.text(c.px(1000) + 14, c.py(0.5) + 4, '0.5 s', { size: 11.5, weight: 700, hue: 'ink-soft' });
  f.text(c.px(1000) + 14, c.py(0.5) + 19, 'lo que declara el proy.', { size: 11, serif: true, hue: 'ink-soft' });

  f.dot(c.px(20) + 3, c.py(5.6) - 4, { hue: 'ink-soft', r: 1.9 });
  f.text(c.px(20) + 12, c.py(5.6), 'un resume', { size: 11, serif: true, hue: 'ink-soft' });
  f.rule(c.px(20) + 84, c.py(5.6) - 4, c.px(20) + 102, c.py(5.6) - 4, { hue: 'ink-soft', width: 1.8 });
  f.text(c.px(20) + 108, c.py(5.6), 'mediana de un tamaño', { size: 11, serif: true, hue: 'ink-soft' });

  const cross = [c.px(200) - 4, c.py(at(node, 200).seconds.median)];
  f.leader([c.px(70), c.py(4) + 38], cross, { hue: 'violet' });
  f.text(c.px(20), c.py(4) + 17, 'bajo 0.5 s hasta 200 MiB desde el node', { size: 11, serif: true, hue: 'violet' });
  f.text(c.px(20), c.py(4) + 31, 'y hasta 50 MiB desde el object store', { size: 11, serif: true, hue: 'teal' });
});
