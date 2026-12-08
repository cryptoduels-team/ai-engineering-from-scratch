'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-3-5', {
  height: 390,
  title: 'Del texto del error al arreglo',
  desc: 'Una figura de decisión con cuatro filas. Un 500 con el texto error resuming actor y un 503 con el texto AssignWorker prerequisite not met significan ambos ACTOR_STATE_CRASHED, y el arreglo es kubectl ate revert actor, que pierde las llamadas desde el último snapshot completado. Un 503 con el texto upstream connect error significa que el proceso salió mientras el estado sigue siendo ACTOR_STATE_RUNNING, y un suspend síncrono lo mueve a CRASHED antes del revert. Un actor en un node detenido devuelve el mismo texto y también queda RUNNING. Un suspend o un revert no lo ayudan mientras el node está caído, y la figura 8.2d tiene los pasos para ese caso. Un 503 tras 5 segundos con el texto no worker has room for the actor significa que el actor está sano y el pool está lleno.',
}, f => {
  f.kicker(20, 18, 'Lo que ve el llamador');
  f.kicker(296, 18, 'Estado del actor');
  f.kicker(456, 18, 'Qué hacer');

  const seen = (y, title, sub, hue = 'rose') => f.box({ x: 20, y, w: 250, h: 60, hue, align: 'left', title, sub });
  const a = seen(28, '500 en 0.08 s', ['error resuming actor lab-c/x1']);
  const b = seen(104, '503 en 0.06 s', ['AssignWorker prerequisite not met', 'got: ACTOR_STATE_CRASHED']);
  const c = seen(196, '503 en 0.06 s', ['upstream connect error or disconnect', 'reset reason: connection termination']);
  const d = seen(288, '503 tras 5.06 s', ['no worker has room for the actor']);

  const crashed = f.box({ x: 296, y: 50, w: 134, h: 92, hue: 'rose', title: 'CRASHED', sub: ['resume actor', 'se rechaza'] });
  const running = f.box({ x: 296, y: 196, w: 134, h: 60, hue: 'rose', dash: 'dashed', title: 'RUNNING', sub: ['el proceso salió'] });
  const suspended = f.box({ x: 296, y: 288, w: 134, h: 60, hue: 'amber', title: 'SUSPENDED', sub: ['el pool está lleno'] });

  const revert = f.box({ x: 456, y: 50, w: 164, h: 92, hue: 'amber', title: 'revert actor', sub: ['de vuelta al último', 'snapshot COMPLETED,', 'llamadas post: fuera'] });
  const suspend = f.box({ x: 456, y: 196, w: 164, h: 60, hue: 'amber', title: 'suspend --mode sync', titleSize: 11.5, sub: ['falla y marca el', 'actor como CRASHED'] });
  const wait = f.box({ x: 456, y: 288, w: 164, h: 60, hue: 'violet', title: 'agrega workers', sub: ['o reintenta luego,', 'ver sección 4.4'] });

  f.arrow(a.right(), [crashed.x - 1, a.cy], { style: 'fail' });
  f.arrow(b.right(), [crashed.x - 1, b.cy - 12], { style: 'fail' });
  f.arrow(c.right(), [running.x - 1, c.cy], { style: 'fail' });
  f.arrow(d.right(), [suspended.x - 1, d.cy], { style: 'fail' });
  f.arrow(crashed.right(), [revert.x - 1, crashed.cy], { style: 'call' });
  f.arrow(running.right(), [suspend.x - 1, running.cy], { style: 'call' });
  f.arrow(suspended.right(), [wait.x - 1, suspended.cy], { style: 'call' });
  f.arrow([538, 195], [538, 143], { style: 'state' });
  f.text(20, 366, 'Un node detenido da el tercer texto también. Luego no mandes revert: ve la figura 8.2d.', { size: 11, serif: true, hue: 'rose' });
  f.text(20, 382, 'Los segundos y nombres son de nuestras runs en el guest servidor x86, dataplane Envoy.', { size: 11, serif: true, hue: 'ink-soft' });
});
