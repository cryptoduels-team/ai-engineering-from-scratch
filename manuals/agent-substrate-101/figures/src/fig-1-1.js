'use strict';

const fs = require('fs');
const path = require('path');
const { figure } = require('../../../_shared/figkit.js');

const read = rel => fs.readFileSync(path.join(__dirname, '../../capture/lab', rel), 'utf8').trim().split('\n').map(line => line.split('\t'));
const trace = read('B-lifecycle/10-trace.tsv');
const ops = read('B-lifecycle/20-trace-ops.tsv');
const first = Number(trace.find(row => row[1] === 'call-1')[3]);
const suspend = Number(ops.find(row => row[1] === 'suspend-async')[2].replace('s', ''));
const samples = trace.filter(row => row[1] === 'state').length - 3;
const idle = trace.find(row => row[1] === 'idle-watch-start')[2].replace('no requests for ', '');
const s2 = value => `${(Math.round(value * 100) / 100).toFixed(2)} s`;

module.exports = figure('fig-1-1', {
  height: 384,
  title: 'Qué hace Substrate y qué te deja a ti',
  desc: `Tres pods de trabajo del WorkerPool counter están en fila. El pod del medio, counter-7cc7dcd596-ffxwt, corre el actor my-counter-1, y los otros dos no corren ningún actor. Debajo, el object store guarda un snapshot para cada actor suspendido, y ate-api-server con Postgres guarda el estado de cada actor. Una flecha ámbar discontinua del object store al actor dice que una petición reanuda el actor, lo que hace Substrate, en ${s2(first)} en nuestra run. Una flecha teal gruesa del actor al object store es SuspendActor, que tú debes llamar: tras ${idle} sin petición el actor estaba RUNNING en ${samples} de ${samples} muestras. Dos listas abajo dividen el trabajo. Substrate reanuda ante una petición, escribe el snapshot en un suspend, rutea cada petición, y limita lo que un actor puede alcanzar. Tú llamas SuspendActor, cambias el número de workers, llamas RevertActor tras un crash, y corres trabajo de GPU en otro lado.`,
}, f => {
  f.kicker(20, 18, 'WorkerPool counter · 3 pods, cada uno admite 1 actor de este tamaño');
  const pod = (x, name, sub, dash) => f.box({ x, y: 28, w: 190, h: 44, hue: 'violet', title: name, sub, titleSize: 11, dash });
  pod(20, 'counter-7cc7dcd596-5tj9h', 'sin actor', 'dashed');
  const host = pod(225, 'counter-7cc7dcd596-ffxwt', 'CPU 1000 de 1000 millicores');
  pod(430, 'counter-7cc7dcd596-p6g2q', 'sin actor', 'dashed');
  const actor = f.box({ x: 235, y: 92, w: 170, h: 44, hue: 'green', title: 'my-counter-1', sub: 'ACTOR_STATE_RUNNING', titleSize: 12.5, strokeWidth: 1.6 });
  f.rule(host.cx, 72, host.cx, 92, { hue: 'green', width: 1.6 });
  const store = f.box({ x: 20, y: 192, w: 300, h: 46, hue: 'teal', title: 'object store', sub: 'un snapshot para cada actor suspendido' });
  const api = f.box({ x: 350, y: 192, w: 270, h: 46, hue: 'blue', title: 'ate-api-server y Postgres', sub: 'el estado de cada actor y worker' });

  f.beat(1);
  f.path(`M60 ${store.y} V114 H${actor.x - 1}`, { style: 'state' });
  f.text(72, 108, 'una petición lo reanuda', { size: 11.5, hue: 'amber' });
  f.text(72, 132, `Esto lo hace Substrate: ${s2(first)}`, { size: 11, serif: true, hue: 'ink-soft' });
  f.beat(2);
  f.path(`M290 ${actor.y + actor.h} V${store.y - 1}`, { style: 'write', width: 2.4 });
  f.text(300, 160, 'SuspendActor', { size: 11.5, hue: 'teal', weight: 700 });
  f.text(300, 176, 'tú debes llamarlo', { size: 11, serif: true, hue: 'ink-soft' });
  f.beat(3);
  f.path(`M${api.cx + 40} ${api.y} V114 H${actor.x + actor.w + 1}`, { style: 'call' });
  f.text(api.cx + 48, 160, 'elige', { size: 11.5 });
  f.text(api.cx + 48, 176, 'el worker', { size: 11.5 });

  f.beat(0);
  f.kicker(20, 268, 'Substrate hace');
  f.kicker(328, 268, 'Tú haces');
  f.box({ x: 20, y: 276, w: 292, h: 96, hue: 'blue', align: 'left', subSize: 11.5, sub: [
    `reanuda un actor ante una petición: ${s2(first)}`,
    `escribe el snapshot en un suspend: ${s2(suspend)}`,
    'rutea cada petición al worker correcto',
    'limita lo que un actor puede alcanzar',
  ] });
  f.box({ x: 328, y: 276, w: 292, h: 96, hue: 'grey', align: 'left', subSize: 11.5, sub: [
    `llama SuspendActor: RUNNING tras ${idle} idle`,
    'cambia spec.replicas: sin autoscaler',
    'llama RevertActor tras un crash',
    'trabajo de GPU fuera: sin soporte de device',
  ] });
});
