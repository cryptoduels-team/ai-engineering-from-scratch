'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, load } = require('../../../_shared/chart.js');

const outages = load(path.join(__dirname, '../../capture/lab/summary/dependency-loss-x86.json')).outages;
const FIRST = -10;
const LAST = 100;
const TOP = 118;
const HEIGHT = 168;
const WIDTH = 172;
const panels = ['postgres', 'ate-api-server', 'kube-apiserver'].map((key, index) => {
  const points = outages[key].per_second.running.filter(point => point.t >= FIRST && point.t <= LAST).sort((a, b) => a.t - b.t);
  const failed = points.filter(point => !point.ok);
  const served = points.filter(point => point.ok);
  const sorted = served.map(point => point.seconds).sort((a, b) => a - b);
  return { key, x: 52 + index * 196, data: outages[key], points, failed, slowest: failed.length ? Math.max(...failed.map(point => point.seconds)) : 0, median: sorted[Math.floor(sorted.length / 2)] };
});
function stretches(points) {
  const out = [];
  let joined = false;
  points.forEach((point, index) => {
    if (!point.ok) {
      joined = false;
      return;
    }
    if (joined && point.t - points[index - 1].t <= 2) out[out.length - 1].push(point);
    else out.push([point]);
    joined = true;
  });
  return out;
}

const names = { postgres: 'Postgres fuera', 'ate-api-server': 'ate-api-server fuera', 'kube-apiserver': 'kube-apiserver fuera' };
const codes = panel => [...new Set(panel.failed.map(point => point.code))];

module.exports = figure('fig-8-2c', {
  height: 352,
  title: 'Cuánto tomó cada petición a un actor en running durante los tres outages',
  desc: `Tres paneles grafican los segundos hasta la respuesta de cada petición al actor en running e-run, una petición por segundo. Sin Postgres, cada request fallida tomó ${panels[0].slowest.toFixed(1)} segundos, el timeout del client, y las requests que estaban abiertas cuando Postgres regresó recibieron un 500. Sin ate-api-server, cada request fallida recibió un 503 tras como máximo ${panels[1].slowest.toFixed(2)} segundos. Sin el API server de Kubernetes, cada request regresó 200 en unos ${panels[2].median.toFixed(2)} segundos.`,
}, f => {
  f.dot(26, 18, { hue: 'rose', r: 3 });
  f.text(36, 22, 'una request fallida', { size: 11, hue: 'ink-soft' });
  f.path('M186 18 H204', { hue: 'green', head: false, width: 2, packet: false });
  f.text(210, 22, 'requests que regresaron 200', { size: 11, hue: 'ink-soft' });
  f.rule(420, 12, 420, 24, { hue: 'ink', dash: 'dashed' });
  f.text(428, 22, 'ready de nuevo', { size: 11, hue: 'ink-soft' });

  panels.forEach((panel, index) => {
    const scale = WIDTH / (LAST - FIRST);
    const x0 = panel.x + (0 - FIRST) * scale;
    f.rect(x0, TOP, panel.data.outage_seconds * scale, HEIGHT, { hue: 'grey', stroke: 'none' });
    const c = chart(f, { x: panel.x, y: TOP, w: WIDTH, h: HEIGHT, xDomain: [FIRST, LAST], yDomain: [0, 10], xTicks: [0, 30, 60, 90], yTicks: [0, 3, 6, 9], xFormat: t => `${t}`, yLabel: index ? undefined : 'segundos hasta la respuesta' });
    f.kicker(panel.x, 50, names[panel.key], { hue: 'ink-soft' });
    f.rule(c.px(panel.data.dependency_ready_t), TOP, c.px(panel.data.dependency_ready_t), TOP + HEIGHT, { hue: 'ink', dash: 'dashed' });
    for (const run of stretches(panel.points)) c.series(run.map(point => [point.t, point.seconds]), { hue: 'green', dots: run.length === 1, width: 2.2, r: 2 });
    for (const point of panel.failed) f.dot(c.px(point.t), c.py(point.seconds), { hue: 'rose', r: 2 });
    panel.c = c;
  });

  const [pg, api, kube] = panels;
  const lines = [
    [pg, 'rose', `code 000: timeout a los ${pg.slowest.toFixed(0)} s,`, `luego ${pg.failed.filter(point => point.code === '500').length} requests recibieron un 500`],
    [api, 'rose', `${codes(api).join(', ')} tras 0.5 a ${api.slowest.toFixed(2)} s:`, 'el parking budget del router'],
    [kube, 'green', 'cada request regresó 200', `en unos ${kube.median.toFixed(2)} s`],
  ];
  for (const [panel, hue, first, second] of lines) {
    const end = panel !== api;
    f.text(end ? panel.x : panel.x + 174, 78, first, { size: 11, serif: true, hue, anchor: end ? undefined : 'end' });
    f.text(end ? panel.x : panel.x + 174, 93, second, { size: 11, serif: true, hue, anchor: end ? undefined : 'end' });
  }
  f.text(320, 340, 'segundo en que se envió la request, contado desde la pérdida de la dependencia', { size: 11.5, serif: true, anchor: 'middle', hue: 'ink-soft' });
});
