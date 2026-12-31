'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

module.exports = figure('fig-4-1', {
  height: 346,
  title: 'De un WorkerPool a dos workers registrados',
  desc: 'El WorkerPool ballast en el namespace lab-c pide dos réplicas con un límite de 2 CPUs y 3 GiB. ate-controller lo lee, escribe un Deployment, y crea un registro Worker en ate-api-server por cada pod. atelet en el node registra cada worker, y el registro pasa a WORKER_STATE_ACTIVE. Cada uno de los dos pods de trabajo informa después de 2 de 1000 actores, 2000 de 2000 millicores y 512Mi de 3008Mi.',
}, f => {
  f.kicker(20, 18, 'Tú escribes');
  f.kicker(260, 18, 'Substrate reconcilia');
  const pool = f.box({ x: 20, y: 28, w: 170, h: 62, hue: 'grey', pad: 8, title: 'WorkerPool ballast', sub: ['replicas: 2', 'limits: cpu 2, memory 3Gi'] });
  const ctrl = f.box({ x: 260, y: 28, w: 140, h: 62, hue: 'blue', title: 'ate-controller', sub: 'una réplica' });
  const api = f.box({ x: 470, y: 28, w: 150, h: 62, hue: 'blue', title: 'ate-api-server', sub: ['Worker b17a6492', 'Worker ee4ba8b4'] });
  f.arrow(pool.right(), [ctrl.x - 1, pool.cy], { style: 'call', label: '1 lee' });
  f.arrow(ctrl.right(), [api.x - 1, ctrl.cy], { style: 'write', label: '2 crea' });

  const dep = f.box({ x: 240, y: 128, w: 180, h: 44, hue: 'grey', title: 'Deployment ballast', sub: 'label ate.dev/worker-pool' });
  f.arrow(ctrl.bottom(), [ctrl.cx, dep.y - 1], { style: 'call', label: '1 escribe' });

  f.rect(20, 212, 600, 122, { fill: 'none', stroke: color('grey-ink'), dash: 'dashed' });
  f.kicker(32, 230, 'Un node');
  const p1 = f.box({ x: 32, y: 240, w: 186, h: 82, hue: 'violet', title: 'worker pod bzgjd', sub: ['ACTORS 2/1000', 'CPU 2000/2000', 'MEMORY 512Mi/3008Mi'] });
  const p2 = f.box({ x: 230, y: 240, w: 186, h: 82, hue: 'violet', title: 'worker pod f65dl', sub: ['ACTORS 2/1000', 'CPU 2000/2000', 'MEMORY 512Mi/3008Mi'] });
  const atelet = f.box({ x: 458, y: 248, w: 150, h: 66, hue: 'violet', title: 'atelet', sub: ['registra cada worker', 'reporta sus runtimes'] });
  f.path(`M${dep.x} ${dep.cy} H${p1.cx} V${p1.y - 1}`, { style: 'call' });
  f.arrow([p2.cx, dep.y + dep.h], [p2.cx, p2.y - 1], { style: 'call' });
  f.text(p2.cx + 8, 196, 'dos pods', { size: 11, serif: true, hue: 'ink-soft', knock: true });
  f.arrow([api.cx, atelet.y], [api.cx, api.y + api.h + 1], { style: 'write', label: '3 registra' });
  f.text(api.cx - 8, 122, '4 WORKER_STATE_ACTIVE', { size: 11, hue: 'amber', anchor: 'end' });
});
