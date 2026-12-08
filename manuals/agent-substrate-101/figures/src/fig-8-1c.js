'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, load } = require('../../../_shared/chart.js');

const store = load(path.join(__dirname, '../../capture/lab/summary/remote-store-x86.json'));
const places = [
  { key: 'remote:0:0', name: 'plain' },
  { key: 'remote-tls:0:0', name: 'TLS' },
  { key: 'remote:0:100', name: '100 Mbit/s' },
  { key: 'remote:0:20', name: '20 Mbit/s' },
  { key: 'remote:100:0', name: '+100 ms' },
];
const sizes = [0, 200, 1000];
const cell = (place, mib) => store.cycles.find(item => `${item.store}:${item.added_round_trip_ms}:${item.rate_mbit}` === place && item.mib === mib);
const panels = [
  { field: 'seconds_to_first_200', name: 'petición al primer 200', x: 56, hue: 'teal', limit: true },
  { field: 'suspend_sync_seconds', name: 'suspend síncrono', x: 362, hue: 'amber', limit: false },
];
const top = 70;
const tall = 240;
const power = exponent => (10 ** exponent).toLocaleString('en-US');
const remote = store.cycles.filter(item => item.store !== 'local');
const cycles = remote.reduce((sum, item) => sum + item.suspend_sync_seconds.n, 0);
const late = remote.reduce((sum, item) => sum + (item.first_answer_codes['504'] || 0), 0);
const plain = cell('remote:0:0', 1000);
const slow = cell('remote:0:20', 200);

module.exports = figure('fig-8-1c', {
  height: 390,
  title: 'Un bucket en otro guest: cada ciclo, en una escala de potencias de diez',
  desc: `Dos paneles grafican cada uno de los ${cycles} ciclos con el bucket en un segundo guest. Sin shaping, una petición a un actor de 1,000 MiB tomó una mediana de ${plain.seconds_to_first_200.median.toFixed(1)} s hasta su primer 200. A 20 Mbit/s, un actor de 200 MiB tomó ${slow.seconds_to_first_200.median.toFixed(1)} s, y su suspend síncrono tomó ${slow.suspend_sync_seconds.median.toFixed(1)} s. En ${late} ciclos la primera respuesta fue un 504 tras 10 s, y una petición posterior regresó 200.`,
}, f => {
  f.dot(26, 18, { hue: 'ink-soft', r: 1.9 });
  f.text(36, 22, 'un ciclo', { size: 11, hue: 'ink-soft' });
  f.rule(110, 18, 128, 18, { hue: 'ink-soft', width: 1.8 });
  f.text(136, 22, 'mediana de cinco ciclos', { size: 11, hue: 'ink-soft' });
  f.rule(300, 18, 318, 18, { hue: 'rose', width: 1.4, dash: 'dashed' });
  f.text(326, 22, 'el router responde 504 tras 10 s', { size: 11, hue: 'ink-soft' });

  for (const panel of panels) {
    const c = chart(f, { x: panel.x, y: top, w: 230, h: tall, xDomain: [-0.5, 4.5], yDomain: [-1, 3], xTicks: [0, 1, 2, 3, 4], yTicks: [-1, 0, 1, 2, 3], xFormat: () => '', yFormat: power, yLabel: `${panel.name}, segundos` });
    places.forEach((place, index) => f.text(c.px(index), top + tall + (index % 2 ? 31 : 17), place.name, { size: 11, anchor: 'middle', hue: 'ink-soft' }));
    if (panel.limit) f.rule(c.px(-0.5), c.py(1), c.px(4.5), c.py(1), { hue: 'rose', width: 1.4, dash: 'dashed' });
    for (const mib of sizes) {
      places.forEach((place, index) => {
        const item = cell(place.key, mib);
        if (!item) return;
        const runs = item[panel.field];
        const middle = c.py(Math.log10(runs.median));
        runs.runs.forEach((value, n) => f.dot(c.px(index) + (n - (runs.runs.length - 1) / 2) * 3.4, c.py(Math.log10(value)), { hue: panel.hue, r: 1.8 }));
        if (runs.n > 1) f.rule(c.px(index) - 12, middle, c.px(index) + 12, middle, { hue: panel.hue, width: 1.4 });
        f.text(c.px(index), c.py(Math.log10(runs.max)) - 8, mib.toLocaleString('en-US'), { size: 11, weight: 700, anchor: 'middle', hue: panel.hue });
      });
    }
  }
  f.text(320, 362, 'el camino del node al bucket en el otro guest', { size: 11.5, serif: true, anchor: 'middle', hue: 'ink-soft' });
  f.text(320, 378, 'el número sobre un grupo son los MiB de data en el actor', { size: 11, serif: true, anchor: 'middle', hue: 'ink-soft' });
});
