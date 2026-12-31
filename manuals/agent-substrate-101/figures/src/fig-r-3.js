'use strict';

const { figure } = require('../../../_shared/figkit.js');

const L = 20;
const M = 250;
const R = 480;
const W = 140;
const H = 62;
const ROWS = [64, 150, 236, 322];
const mid = row => ROWS[row] + H / 2;
const CODE = { style: 'state', hue: 'ink-mute', dash: 'dotted' };
const key = [
  'flecha ámbar: cambio de estado visto en nuestras runs. rosa: un fallo.',
  'flecha gris punteada: transición leída en el código, no corrida.',
  'borde discont.: estado por el que pasa un workflow. doble: el registro se borra.',
  'Request a un actor CRASHED: 503 con body AssignWorker prerequisite not met.',
  'ResumeActor en un actor CRASHED: FailedPrecondition.',
  'SuspendActor en un actor SUSPENDED no cambia nada.',
];

module.exports = figure('fig-r-3', {
  height: 596,
  title: 'Los siete estados del actor, cada transición, y lo que una request regresa en cada estado',
  desc: 'Una figura de referencia de estados con el número de enum de cada estado. CreateActor hace un actor en 4 SUSPENDED. ResumeActor lo mueve por 1 RESUMING a 2 RUNNING, y SuspendActor lo mueve por 3 SUSPENDING de vuelta a SUSPENDED. Un resume fallido, una sandbox perdida, o un suspend fallido lo mueve a 5 CRASHED, donde una request regresa 503. RevertActor mueve un actor crashed, running, o suspendido por 7 REVERTING a SUSPENDED. DeleteActor mueve un actor en cualquier estado a 6 DELETING. Cada caja dice lo que una request regresó en nuestras runs.',
}, f => {
  f.rect(L, ROWS[0], W, ROWS[3] + H - ROWS[0], { hue: 'amber' });
  f.text(L + W / 2, 250, '4 SUSPENDED', { size: 12, weight: 700, anchor: 'middle' });
  f.text(L + W / 2, 267, 'no retiene worker', { size: 11, serif: true, hue: 'ink-soft', anchor: 'middle' });
  f.text(L + W / 2, 282, 'request: 200 en 0.36 s', { size: 11, serif: true, hue: 'ink-soft', anchor: 'middle' });
  f.text(L + W / 2, 297, 'tras un resume', { size: 11, serif: true, hue: 'ink-soft', anchor: 'middle' });

  f.rect(R, ROWS[0], W, ROWS[2] + H - ROWS[0], { hue: 'amber' });
  f.text(R + W / 2, 122, '2 RUNNING', { size: 12, weight: 700, anchor: 'middle' });
  f.text(R + W / 2, 139, 'retiene un worker', { size: 11, serif: true, hue: 'ink-soft', anchor: 'middle' });
  f.text(R + W / 2, 154, 'request: 200 en', { size: 11, serif: true, hue: 'ink-soft', anchor: 'middle' });
  f.text(R + W / 2, 169, '0.06 a 0.09 s', { size: 11, serif: true, hue: 'ink-soft', anchor: 'middle' });
  f.text(R + W / 2, 214, 'el proceso sale:', { size: 11, serif: true, hue: 'rose', anchor: 'middle' });
  f.text(R + W / 2, 229, 'aún RUNNING,', { size: 11, serif: true, hue: 'rose', anchor: 'middle' });
  f.text(R + W / 2, 244, 'request: 503', { size: 11, serif: true, hue: 'rose', anchor: 'middle' });

  const state = (row, title, sub, extra = {}) => f.box({ x: M, y: ROWS[row], w: W, h: H, hue: 'amber', title, titleSize: 12, sub, pad: 4, dash: 'dashed', ...extra });
  state(0, '3 SUSPENDING', ['escribe un checkpoint', 'request: 200 no aplica']);
  state(1, '1 RESUMING', ['restaura la sandbox', 'request: 200 no aplica']);
  state(2, '5 CRASHED', ['hasta RevertActor', 'request: 503 en 0.06 s'], { hue: 'rose', dash: undefined, strokeWidth: 2 });
  state(3, '7 REVERTING', ['último snap durable', 'request: 200 no aplica']);

  f.line(90, 22, 90, ROWS[0] - 1, {});
  f.text(98, 40, 'CreateActor', { size: 11 });

  f.arrow([R, mid(0)], [M + W + 1, mid(0)], { style: 'state', label: 'SuspendActor', labelSize: 11 });
  f.arrow([M, mid(0)], [L + W + 1, mid(0)], { style: 'state', label: 'checkpoint', labelSize: 11, note: 'node o bucket' });
  f.arrow([L + W, mid(1)], [M - 1, mid(1)], { style: 'state', label: 'ResumeActor', labelSize: 11, note: 'cada request' });
  f.arrow([M + W, mid(1)], [R - 1, mid(1)], { style: 'state' });
  f.text(R - 6, mid(1) + 15, 'ready', { size: 11, serif: true, hue: 'ink-soft', anchor: 'end' });

  f.path(`M${M + W} ${ROWS[0] + 54} H435 V${ROWS[2] + 12} H${M + W + 1}`, CODE);
  f.text(429, ROWS[1] - 7, 'suspend falló', { size: 11, serif: true, hue: 'ink-soft', anchor: 'end' });

  f.arrow([320, ROWS[1] + H], [320, ROWS[2] - 1], { style: 'fail', label: 'resume falló', labelSize: 11 });
  f.arrow([R, mid(2) + 10], [M + W + 1, mid(2) + 10], { style: 'fail', label: 'sandbox perdida', labelSize: 11, note: 'pod u OOM' });
  f.arrow([320, ROWS[2] + H], [320, ROWS[3] - 1], { style: 'state', label: 'RevertActor', labelSize: 11 });

  f.arrow([M, ROWS[3] + 18], [L + W + 1, ROWS[3] + 18], { style: 'state', label: 'reverted', labelSize: 11 });
  f.arrow([L + W, ROWS[3] + 46], [M - 1, ROWS[3] + 46], { ...CODE, label: 'RevertActor', labelSize: 11 });
  f.path(`M550 ${ROWS[2] + H} V${mid(3)} H${M + W + 1}`, CODE);
  f.text(470, mid(3) - 6, 'RevertActor', { size: 11, hue: 'ink-mute', anchor: 'middle' });

  const dy = 414;
  f.box({ x: M, y: dy, w: W, h: 50, hue: 'amber', title: '6 DELETING', titleSize: 12, sub: ['detiene el workload'], pad: 4, double: true });
  f.text(L, dy + 29, 'DeleteActor, en todo estado', { size: 11 });
  f.arrow([206, dy + 25], [M - 1, dy + 25], {});
  f.arrow([M + W, dy + 25], [440, dy + 25], { style: 'state' });
  f.text(448, dy + 29, 'el registro se borra', { size: 11, serif: true, hue: 'ink-soft' });

  key.forEach((line, index) => f.text(L, 494 + index * 17, line, { size: 11, serif: true, hue: 'ink-soft' }));
});
