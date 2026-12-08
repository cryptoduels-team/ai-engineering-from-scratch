'use strict';

const fs = require('fs');
const path = require('path');
const { figure } = require('../../../_shared/figkit.js');

const lab = path.join(__dirname, '../../capture/lab/G-dataplane/envoy/ingress-auth');
const results = fs.readFileSync(path.join(lab, '51-rightid-results.txt'), 'utf8');
const seconds = Number(/23-rightid-https-443[\s\S]*?code=200 t=([0-9.]+)/.exec(results)[1]);
const log = fs.readFileSync(path.join(lab, '52-router-log-atenet-router.log'), 'utf8').trim().split('\n').map(line => JSON.parse(line));
const request = log.find(entry => entry.msg === 'Request' && entry.host === 'atenet-router.ate-system.svc');
const trace = log.filter(entry => entry.trace_id === request.trace_id);
const stamp = entry => {
  const [, clock, fraction] = /T(\d\d:\d\d:\d\d)\.(\d+)Z/.exec(entry.time);
  const [h, m, s] = clock.split(':').map(Number);
  return (h * 3600 + m * 60 + s) * 1000 + Number(`0.${fraction}`) * 1000;
};
const asked = trace.find(entry => entry.msg === 'ResumeActor');
const answered = trace.find(entry => entry.msg === 'ResumeActor result');
const resumeMs = stamp(answered) - stamp(asked);
const state = answered.state;
const totalMs = Math.round(seconds * 1000);

const lanes = [
  { x: 74, w: 112, title: 'caller pod', sub: 'atenet-client', hue: 'olive' },
  { x: 214, w: 112, title: 'atenet-router', sub: 'Service port 443', hue: 'indigo' },
  { x: 354, w: 112, title: 'ate-api-server', sub: 'control plane', hue: 'blue' },
  { x: 474, w: 100, title: 'Postgres', sub: 'actor rows', hue: 'teal' },
  { x: 580, w: 100, title: 'worker pod', sub: 'my-counter-1', hue: 'violet' },
];

const rows = [
  [0, 1, 'call', 'POST / over mTLS', 'header ate-target-actor'],
  [1, 2, 'call', 'ResumeActor', 'en cada petición'],
  [2, 3, 'call', 'leer fila del actor', null],
  [2, 1, 'reply', state, 'worker IP y SPIFFE ID'],
  [1, 4, 'event', 'mTLS CONNECT al worker', 'luego puerto del actor 80'],
  [4, 1, 'reply', '200', null],
  [1, 0, 'reply', '200', `${totalMs} ms en el llamador`],
];
const yOf = index => 84 + index * 46;

module.exports = figure('fig-6-1', {
  height: 410,
  title: 'Una petición a través de atenet-router a un actor en running',
  desc: `Cinco líneas de vida: un caller pod con la identidad atenet-client, atenet-router, ate-api-server, Postgres, y el worker pod que corre my-counter-1. Siete intercambios numerados: el caller manda POST sobre mutual TLS con el header ate-target-actor, el router llama ResumeActor, ate-api-server lee la fila del actor, y esta devuelve ${state} con el worker IP y el SPIFFE ID. Esa llamada tomó ${resumeMs.toFixed(1)} milisegundos. El router abre un CONNECT mTLS al worker, el actor responde 200, y el caller tiene el 200 tras ${totalMs} milisegundos.`,
}, f => {
  lanes.forEach(lane => {
    f.box({ x: lane.x, y: 8, w: lane.w, h: 40, hue: lane.hue, title: lane.title, sub: lane.sub, titleSize: 11, anchor: 'middle', pad: 3 });
    f.lifeline(lane.x, 48, 400);
  });
  const bx = lanes[1].x - 12;
  f.rule(bx, yOf(1), bx, yOf(3), { hue: 'ink', width: 1.4 });
  f.rule(bx, yOf(1), bx + 6, yOf(1), { hue: 'ink', width: 1.4 });
  f.rule(bx, yOf(3), bx + 6, yOf(3), { hue: 'ink', width: 1.4 });
  f.text(bx - 8, yOf(2) - 2, `${resumeMs.toFixed(1)} ms`, { size: 12, weight: 700, anchor: 'end' });
  f.text(bx - 8, yOf(2) + 13, `de los ${totalMs} ms`, { size: 11, serif: true, hue: 'ink-soft', anchor: 'end' });
  rows.forEach(([from, to, style, label, note], index) => {
    const y = yOf(index);
    f.beat(index + 1);
    f.step(12, y, index + 1);
    const x1 = lanes[from].x;
    const x2 = lanes[to].x;
    f.arrow([x1, y], [x2 + (x2 > x1 ? -1 : 1), y], { style, label, note: note || undefined });
  });
});
