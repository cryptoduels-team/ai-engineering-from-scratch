'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const turns = load(path.join(__dirname, '../../capture/lab/summary/kagent-turns-x86.json'));
const resume = turns.resume_seconds.turns_only;
const suspend = turns.suspend_seconds;
const dwell = stat => `${stat.median.toFixed(2)} s median of ${stat.n}`;

const W = 150;
const H = 50;
const COL = [14, 245, 476];
const TOP = 44;
const LOW = 176;

module.exports = figure('fig-3-2', {
  height: 366,
  title: 'Los siete estados del actor y las transiciones entre ellos',
  desc: `Una figura de estados con los siete estados del enum ActorState en v1.0.0. CreateActor crea un actor en ACTOR_STATE_SUSPENDED. ResumeActor lo mueve a través de ACTOR_STATE_RESUMING a ACTOR_STATE_RUNNING. SuspendActor lo mueve a través de ACTOR_STATE_SUSPENDING y lo devuelve a ACTOR_STATE_SUSPENDED. Un restore fallido, un worker pod perdido, un memory kill o un suspend fallido lo mueve a ACTOR_STATE_CRASHED, donde una petición recibe 503. La única flecha que sale de ACTOR_STATE_CRASHED es RevertActor, que mueve el actor a través de ACTOR_STATE_REVERTING a ACTOR_STATE_SUSPENDED. DeleteActor mueve un actor en cualquier estado a ACTOR_STATE_DELETING. En la run de kagent, en un segundo guest servidor x86 con 16 vCPU y 31 GB, un actor pasó una mediana de ${resume.median.toFixed(2)} s en ACTOR_STATE_RESUMING a través de ${resume.n} turnos y ${suspend.median.toFixed(2)} s en ACTOR_STATE_SUSPENDING a través de ${suspend.n} suspends. Una flecha gris punteada es una transición que leímos en el código y no corrimos.`,
}, f => {
  const state = (col, y, name, sub, hue = 'amber', extra = {}) => f.box({ x: COL[col], y, w: W, h: H, hue, titleSize: 11, pad: 2, title: `ACTOR_STATE_${name}`, sub, ...extra });
  const suspended = state(0, TOP, 'SUSPENDED', 'sin sandbox, sin worker');
  const resuming = state(1, TOP, 'RESUMING', dwell(resume));
  const running = state(2, TOP, 'RUNNING', 'una sandbox en un worker');
  const reverting = state(0, LOW, 'REVERTING', 'llamadas post se pierden');
  const crashed = state(1, LOW, 'CRASHED', 'una petición recibe 503', 'rose', { strokeWidth: 2 });
  const suspending = state(2, LOW, 'SUSPENDING', dwell(suspend));

  const label = (x, y, content, options = {}) => f.text(x, y, content, { size: 11, serif: true, hue: options.hue || 'ink-soft', anchor: options.anchor, weight: options.weight });
  const gap = (a, b) => (a.x + W + b.x) / 2;

  label(89, 16, 'CreateActor', { anchor: 'middle' });
  f.arrow([89, 22], [89, TOP - 1], { style: 'call' });

  f.arrow(suspended.right(), [resuming.x - 1, suspended.cy], { style: 'state' });
  label(gap(suspended, resuming), suspended.cy - 8, 'ResumeActor', { anchor: 'middle' });
  f.arrow(resuming.right(), [running.x - 1, resuming.cy], { style: 'state' });
  label(gap(resuming, running), resuming.cy - 8, 'restaurado', { anchor: 'middle' });

  f.arrow([596, TOP + H], [596, LOW - 1], { style: 'state' });
  label(588, 154, 'SuspendActor', { anchor: 'end' });
  f.path(`M554 ${LOW + H} V250 H5 V${suspended.cy} H13`, { style: 'state' });
  label(300, 244, 'el snapshot está en el node');

  f.arrow([293, TOP + H], [293, LOW - 1], { style: 'fail' });
  label(285, 154, 'restore falló', { anchor: 'end', hue: 'rose' });
  f.path(`M512 ${TOP + H} V124 H363 V${LOW - 1}`, { style: 'fail' });
  label(504, 118, 'worker pod gone, memory kill', { anchor: 'end', hue: 'rose' });
  f.arrow(suspending.left(), [crashed.x + W + 1, suspending.cy], { style: 'fail' });
  label(gap(crashed, suspending), suspending.cy - 8, 'suspend', { anchor: 'middle', hue: 'rose' });
  label(gap(crashed, suspending), suspending.cy + 16, 'fallido', { anchor: 'middle', hue: 'rose' });

  f.arrow(crashed.left(), [reverting.x + W + 1, crashed.cy], { style: 'state', width: 2 });
  label(gap(reverting, crashed), crashed.cy - 8, 'RevertActor', { anchor: 'middle', hue: 'ink', weight: 700 });
  label(gap(reverting, crashed), crashed.cy + 16, 'la única', { anchor: 'middle' });
  label(gap(reverting, crashed), crashed.cy + 30, 'salida', { anchor: 'middle' });
  f.arrow([70, LOW], [70, TOP + H + 1], { style: 'state' });
  label(78, 138, 'último snapshot durable');
  f.arrow([34, TOP + H], [34, LOW - 1], { hue: 'ink-mute', dash: 'dotted' });

  const deleting = f.box({ x: COL[2], y: 298, w: W, h: H, hue: 'grey', titleSize: 11, pad: 2, title: 'ACTOR_STATE_DELETING', sub: 'luego el actor se va', double: true });
  label(deleting.cx, 278, 'DeleteActor, en todo estado', { anchor: 'middle' });
  f.arrow([deleting.cx, 283], [deleting.cx, 297], { style: 'call' });

  f.path('M14 286 H40', { style: 'state', head: false });
  f.path('M48 286 H76', { style: 'fail', head: false });
  label(84, 290, 'en nuestras trazas: ámbar = cambio de estado, rosa = fallo');
  f.path('M14 304 H76', { hue: 'ink-mute', dash: 'dotted', head: false });
  label(84, 308, 'leído en el código, no corrido: RevertActor en SUSPENDED');
  label(14, 326, 'No dibujado, solo código: RevertActor en un actor RUNNING.');
  label(14, 342, 'Tiempos en RESUMING y SUSPENDING: run de kagent, actores files-only.');
  label(14, 358, 'Un proceso que sale deja el actor RUNNING. Sección 3.5 tiene el caso.');
  void running;
});
