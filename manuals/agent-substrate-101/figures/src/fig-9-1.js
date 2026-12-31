'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const run = load(path.join(__dirname, '../../capture/lab/summary/demos-x86.json')).idle_suspender;
const first = run.suspends[0];
const wake = run.requests.find(request => request.kind === 'resumed' && request.t > first.t);

module.exports = figure('fig-9-1', {
  height: 276,
  title: 'Cómo se suspende un actor por inactividad',
  desc: `El cliente envía una petición a un programa en Python. El programa la reenvía mediante kubectl ate proxy a atenet-router y al actor. Guarda la hora de la última petición de cada actor. En la prueba, llamó a SuspendActor para suspender al actor ${first.actor} tras ${first.idle_seconds} segundos de inactividad, y la llamada tomó ${first.seconds} segundos. Una petición posterior encontró al actor ${wake.actor} suspendido, y el enrutador lo reanudó en ${wake.seconds} segundos.`,
}, f => {
  f.kicker(16, 24, 'una petición');
  const client = f.box({ x: 16, y: 36, w: 80, h: 46, hue: 'olive', title: 'cliente', sub: 'curl' });
  const suspender = f.box({ x: 124, y: 36, w: 156, h: 46, hue: 'plum', title: 'temporizador', sub: 'programa en Python', titleSize: 12 });
  const proxy = f.box({ x: 308, y: 36, w: 156, h: 46, hue: 'olive', title: 'kubectl ate proxy', sub: 'uno por actor' });
  const router = f.box({ x: 492, y: 36, w: 132, h: 46, hue: 'indigo', title: 'atenet-router', sub: 'llama ResumeActor' });
  f.arrow(client.right(), suspender.left(), { style: 'call' });
  f.arrow(suspender.right(), proxy.left(), { style: 'call' });
  f.arrow(proxy.right(), router.left(), { style: 'call' });

  f.kicker(16, 128, 'la decisión');
  const table = f.box({ x: 124, y: 140, w: 156, h: 92, hue: 'plum', title: 'última petición', sub: ['busy: hace 2 s', `bursty: hace ${first.idle_seconds} s`, 'rare: suspendido'] });
  f.arrow(suspender.bottom(), table.top(), { style: 'write' });
  f.text(210, 116, 'escribe en cada request', { size: 11, hue: 'teal' });
  const api = f.box({ x: 308, y: 163, w: 156, h: 46, hue: 'blue', title: 'ate-api-server', sub: 'SuspendActor' });
  const actor = f.box({ x: 492, y: 163, w: 132, h: 46, hue: 'green', title: 'actor bursty', sub: 'uno de dos lugares' });
  f.arrow(table.right(), api.left(), { style: 'state' });
  f.arrow(api.right(), actor.left(), { style: 'state' });
  f.text(386, 254, `quieto ${first.idle_seconds} s, así que suspend: ${first.seconds} s`, { size: 11, hue: 'amber', anchor: 'middle' });
  f.arrow(router.bottom(), actor.top(), { style: 'call' });
  f.text(548, 126, `resume, ${wake.seconds} s`, { size: 11, anchor: 'end', knock: true });
});
