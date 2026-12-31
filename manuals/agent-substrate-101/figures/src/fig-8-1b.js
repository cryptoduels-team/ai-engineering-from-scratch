'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, load } = require('../../../_shared/chart.js');

const store = load(path.join(__dirname, '../../capture/lab/summary/object-store-x86.json'));
const places = [
  { key: 'incluster:0', name: 'adentro' },
  { key: 'external:0', name: 'afuera' },
  { key: 'external:20', name: '+20 ms' },
  { key: 'external:100', name: '+100 ms' },
];
const sizes = [0, 200, 1000];
const cell = (place, mib) => store.cycles.find(item => `${item.store}:${item.added_round_trip_ms}` === place && item.mib === mib);
const panels = [
  { field: 'resume_from_store_seconds', name: 'resume desde el bucket', x: 56, hue: 'teal' },
  { field: 'suspend_sync_seconds', name: 'suspend síncrono', x: 356, hue: 'amber' },
];
const two = value => value.toFixed(2);
const far = cell('external:20', 1000);
const near = cell('external:0', 1000);
const cycles = store.cycles.reduce((sum, item) => sum + item.resume_from_store_seconds.n, 0);

module.exports = figure('fig-8-1b', {
  height: 356,
  title: 'Un bucket fuera del cluster, y 20 o 100 ms de round trip añadido',
  desc: `Dos paneles grafican cada uno de los ${cycles} ciclos en un guest. Con el bucket fuera del cluster y sin retardo añadido, un resume de 1,000 MiB desde el bucket tomó una mediana de ${two(near.resume_from_store_seconds.median)} s. Con 20 ms de round trip añadido tomó ${two(far.resume_from_store_seconds.median)} s, y el suspend síncrono tomó ${two(far.suspend_sync_seconds.median)} s contra ${two(near.suspend_sync_seconds.median)} s. A 100 ms solo se midieron actores sin data en memoria.`,
}, f => {
  f.dot(26, 18, { hue: 'ink-soft', r: 1.9 });
  f.text(36, 22, 'un ciclo', { size: 11, hue: 'ink-soft' });
  f.rule(120, 18, 138, 18, { hue: 'ink-soft', width: 1.8 });
  f.text(146, 22, 'medianas de un tamaño', { size: 11, hue: 'ink-soft' });
  f.text(620, 22, 'sin medir: 200 y 1,000 MiB a +100 ms', { size: 11, serif: true, anchor: 'end', hue: 'ink-soft' });

  for (const panel of panels) {
    const c = chart(f, { x: panel.x, y: 70, w: 226, h: 232, xDomain: [-0.4, 3.4], yDomain: [0, 12], xTicks: [0, 1, 2, 3], yTicks: [0, 2, 4, 6, 8, 10, 12], xFormat: index => places[index].name, yLabel: `${panel.name}, segundos` });
    for (const mib of sizes) {
      const points = [];
      places.forEach((place, index) => {
        const item = cell(place.key, mib);
        if (!item) return;
        const runs = item[panel.field];
        points.push([index, runs.median]);
        runs.runs.forEach((value, n) => f.dot(c.px(index) + (n - (runs.runs.length - 1) / 2) * 3.4, c.py(value), { hue: panel.hue, r: 1.8 }));
      });
      c.series(points, { hue: panel.hue, dots: false, width: 1.6 });
      const [lastX, lastY] = points[points.length - 1];
      f.text(c.px(lastX) + 12, c.py(lastY) + (mib === 1000 ? -9 : 4), `${mib.toLocaleString('en-US')} MiB`, { size: 11, weight: 700, hue: panel.hue });
    }
  }
  f.text(320, 344, 'dónde está el bucket, y el round trip añadido entre el node y el bucket', { size: 11.5, serif: true, anchor: 'middle', hue: 'ink-soft' });
});
