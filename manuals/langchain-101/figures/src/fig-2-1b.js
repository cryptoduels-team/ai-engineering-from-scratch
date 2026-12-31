'use strict';

const fs = require('fs');
const path = require('path');
const { figure } = require('../../../_shared/figkit.js');

const read = name => fs.readFileSync(path.join(__dirname, '../../capture/lab/internals', name), 'utf8');

const channels = read('02-channels/trace.txt');
const orderRuns = [...channels.matchAll(/^slow node=(\w+): finish order \(node, model seconds\)=\[(.*)\]\s+merged list=\[([^\]]*)\]$/gm)].map(m => ({
  label: `${m[1]} pidió 60 palabras`,
  finished: [...m[2].matchAll(/\('(\w+)', ([\d.]+)\)/g)].map(x => ({ name: x[1], s: Number(x[2]) })),
  applied: m[3].split(',').map(s => s.trim().replace(/'/g, '')),
  kinds: {},
}));
if (orderRuns.length !== 6) throw new Error('fig-2-1b: expected six finish-order runs');

const send = read('06-send-command/trace.txt');
const partB = send.slice(send.indexOf('## B.'), send.indexOf('## C.'));
const step2 = partB.slice(partB.indexOf('PLAN step=2'));
const finished = [...step2.matchAll(/^\s+done (\w+)\s/gm)].map(m => ({ name: m[1], s: null }));
const update = /UPDATE order=\[([^\]]*)\]/.exec(step2)[1];
const applied = [...update.matchAll(/"(\w+)@\('(__pregel_\w+)'/g)].map(m => ({ name: m[1], kind: m[2] }));
const kinds = Object.fromEntries(applied.map(a => [a.name, a.kind]));
const mixed = { label: 'Command y Send', finished, applied: applied.map(a => a.name), kinds };
const runs = [...orderRuns, mixed];
const bFirst = orderRuns.filter(r => r.finished[0].name === 'b').length;
const sameMerge = orderRuns.filter(r => r.applied.join() === 'a,b').length;

const LX = 210;
const RX = 452;
const BW = 64;
const BH = 24;
const GAP = 12;
const RH = 46;

module.exports = figure('fig-2-1b', {
  height: 440,
  title: 'El orden en que terminan las tareas frente al orden en que aplican sus escrituras',
  desc: `Siete supersteps con dos tareas paralelas cada uno, registrados con Qwen3 4B en el guest servidor x86. A la izquierda, las tareas en el orden en que regresaron, con los segundos de su llamada al modelo. A la derecha, el orden en que apply_writes aplicó sus escrituras. En seis ejecuciones, los nodos a y b le piden al modelo una respuesta y agregan a una lista con operator.add. b regresó primero en ${bFirst} de 6 ejecuciones, y la lista fue a, b en ${sameMerge} de 6. En el último superstep, el nodo ${applied[0].name} fue iniciado por Command(goto) como tarea PULL y el nodo ${applied[1].name} por un Send como tarea PUSH. ${finished[0].name} terminó primero, y ${applied[0].name} aún así aplicó primero, porque las rutas PULL se ordenan antes que las PUSH.`,
}, f => {
  f.kicker(LX, 22, 'orden en que regresaron');
  f.kicker(RX, 22, 'orden aplicado');
  f.text(LX, 40, 'segundos de modelo debajo de cada una', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(RX, 40, 'ordenadas por ruta de task', { size: 11, serif: true, hue: 'ink-soft' });
  runs.forEach((run, r) => {
    const y = 60 + r * RH + (r === runs.length - 1 ? 16 : 0);
    f.beat(r + 1);
    f.text(20, y + 16, run.label, { size: 11.5, hue: 'ink' });
    run.finished.forEach((t, k) => {
      const push = run.kinds[t.name] === '__pregel_push';
      const b = f.box({ x: LX + k * (BW + GAP), y, w: BW, h: BH, hue: 'amber', title: t.name, titleSize: 12, dash: push ? 'dashed' : undefined, pad: 4 });
      f.text(b.cx, y + BH + 13, t.s === null ? (push ? 'PUSH' : 'PULL') : `${t.s.toFixed(2)} s`, { size: 11, serif: true, hue: 'ink-soft', anchor: 'middle' });
    });
    run.applied.forEach((name, k) => {
      const push = run.kinds[name] === '__pregel_push';
      const b = f.box({ x: RX + k * (BW + GAP), y, w: BW, h: BH, hue: 'indigo', title: name, titleSize: 12, dash: push ? 'dashed' : undefined, pad: 4 });
      const label = run.kinds[name] ? (push ? 'PUSH' : 'PULL') : `ítem ${k + 1}`;
      f.text(b.cx, y + BH + 13, label, { size: 11, serif: true, hue: 'ink-soft', anchor: 'middle' });
    });
    f.arrow([LX + 2 * BW + GAP + 8, y + BH / 2], [RX - 8, y + BH / 2], { style: 'state', label: r === 0 ? 'apply_writes' : undefined });
  });
  f.beat(0);
  f.rule(16, 60 + 6 * RH + 4, 624, 60 + 6 * RH + 4, { hue: 'ink-mute', opacity: 0.4 });
  f.rect(20, 418, 22, 14, { hue: 'amber', dash: 'dashed' });
  f.text(48, 429, 'una task PUSH de un Send', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(300, 429, `b regresó primero en ${bFirst} de 6, lista a, b en ${sameMerge} de 6`, { size: 11, hue: 'indigo' });
});
