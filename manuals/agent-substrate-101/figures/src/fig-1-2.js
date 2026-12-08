'use strict';

const fs = require('fs');
const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { flat } = require('../../../_shared/forms.js');

const trace = fs.readFileSync(path.join(__dirname, '../../capture/lab/B-lifecycle/10-trace.tsv'), 'utf8').trim().split('\n').map(line => line.split('\t'));
const first = Number(trace.find(row => row[1] === 'call-1')[3]);
const running = JSON.parse(fs.readFileSync(path.join(__dirname, '../../capture/lab/B-lifecycle/12-actor-running.json'), 'utf8'));
const workerIp = running.status.workerAssignment.workerPodIps[0];
const warm = trace.filter(row => /^call-[2-5]$/.test(row[1])).map(row => Number(row[3])).sort((a, b) => a - b);
const typical = (warm[1] + warm[2]) / 2;
const log = fs.readFileSync(path.join(__dirname, '../../capture/lab/B-lifecycle/27-lifecycle.log'), 'utf8').trim().split('\n').map(line => JSON.parse(line));
const stamp = text => Date.parse(text.slice(0, 23) + 'Z') / 1000 + Number('0.000' + text.slice(23).replace('Z', ''));
const restoring = log.find(line => line.message === 'Actor restoring');
const restored = log.find(line => line.message === 'Actor restored' && line.span_id === restoring.span_id);
const restore = stamp(restored.time) - stamp(restoring.time);

const BASE = 68;
const lanes = [
  { title: 'curl', sub: 'client', hue: 'olive', draw: (f, x) => flat.terminal(f, x, BASE - 34, 'olive') },
  { title: 'kubectl ate', sub: 'proxy actor', hue: 'olive', draw: (f, x) => flat.unit(f, x, BASE - 42, 'olive', { w: 40, h: 42, mark: 'kubernetes' }) },
  { title: 'atenet-router', sub: 'dataplane', hue: 'indigo', draw: (f, x) => flat.gateway(f, x, BASE - 40, 'indigo', { mark: 'envoy' }) },
  { title: 'ate-api-server', sub: 'control plane', hue: 'blue', draw: (f, x) => flat.tower(f, x, BASE - 48, 'blue', { mark: 'substrate' }) },
  { title: 'Postgres', sub: 'actor rows', hue: 'teal', draw: (f, x) => flat.cylinder(f, x, BASE - 58, 'teal', { mark: 'postgresql' }) },
  {
    title: 'worker pod',
    sub: 'my-counter-1',
    hue: 'violet',
    draw: (f, x) => {
      flat.frame(f, x, BASE - 48, 'violet', { w: 64, h: 48 });
      flat.shell(f, x, BASE - 42, 'violet', { w: 56, h: 38, mark: 'gvisor', zone: 22 });
      flat.stack(f, x + 12, BASE - 36, 'green', { w: 24, h: 26 });
    },
  },
];
const cx = index => 60 + index * 104;
const TOP = 136;

const rows = [
  [0, 1, 'call', 'POST localhost:8000/', null],
  [1, 2, 'event', 'mTLS CONNECT to port 8444', 'a través de un kube-apiserver port-forward'],
  [2, 3, 'call', 'ResumeActor', 'se manda en cada petición'],
  [3, 4, 'call', 'leer la fila del actor', 'ACTOR_STATE_SUSPENDED'],
  [3, 4, 'write', 'tomar el lease, bind de un worker', null],
  [3, 5, 'state', 'atelet restaura el golden snapshot', `SUSPENDED to RUNNING, ${restore.toFixed(2)} s en un resume posterior`],
  [3, 2, 'reply', `worker ${workerIp}`, 'con su ID SPIFFE'],
  [2, 5, 'event', 'CONNECT to port 8443', 'luego puerto del actor 80'],
  [1, 0, 'reply', '200, count: 1', `${first.toFixed(3)} s en el cliente`],
];

module.exports = figure('fig-1-2', {
  height: 576,
  title: 'La primera petición a my-counter-1',
  desc: `Seis líneas de vida, cada una bajo un pequeño dibujo de su parte: curl como un terminal, el kubectl ate proxy actor como una unidad pequeña con la marca de Kubernetes, atenet-router como un gateway con la marca de Envoy, ate-api-server como un servidor con la marca de Agent Substrate, Postgres como un cilindro con su marca, y el worker pod como un frame que contiene un sandbox gVisor y el actor. Nueve intercambios numerados: curl manda POST a 127.0.0.1:8000, el proxy abre un CONNECT mTLS al puerto 8444 del router a través de un kube-apiserver port-forward, el router llama ResumeActor, ate-api-server lee la fila del actor y la encuentra suspendida, toma el lease y bind a un worker, hace que atelet restaure el golden snapshot para que el actor pase de SUSPENDED a RUNNING, y devuelve el worker ${workerIp} al router. El router abre un CONNECT al puerto 8443 del worker, y curl recibe 200 con count 1 tras ${first.toFixed(3)} segundos. Los pasos 5 y 6 tienen números ámbar porque solo ocurren cuando el actor está suspendido. En un resume posterior del mismo actor la restauración tomó ${restore.toFixed(2)} segundos, y una petición al actor en running tomó ${typical.toFixed(3)} segundos.`,
}, f => {
  lanes.forEach((lane, index) => {
    lane.draw(f, cx(index));
    f.text(cx(index), BASE + 16, lane.title, { size: 11, weight: 700, hue: lane.hue, anchor: 'middle' });
    f.text(cx(index), BASE + 30, lane.sub, { size: 11, serif: true, hue: 'ink-soft', anchor: 'middle' });
    f.lifeline(cx(index), BASE + 36, 544);
  });
  rows.forEach(([from, to, style, label, note], index) => {
    const y = TOP + index * 46;
    f.beat(index + 1);
    f.step(16, y, index + 1, { hue: index === 4 || index === 5 ? 'amber' : 'ink' });
    const x1 = cx(from);
    const x2 = cx(to);
    f.arrow([x1, y], [x2 + (x2 > x1 ? -1 : 1), y], { style, label, note: note || undefined });
  });
  f.beat(0);
  f.step(16, 560, 5, { hue: 'amber' });
  f.step(38, 560, 6, { hue: 'amber' });
  f.text(54, 564, `solo cuando el actor está suspendido. Un actor en running los omite y responde en ${typical.toFixed(3)} s.`, { size: 11, serif: true, hue: 'ink-soft', knock: true });
});
