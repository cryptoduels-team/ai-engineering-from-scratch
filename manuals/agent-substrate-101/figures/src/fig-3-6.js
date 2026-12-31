'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-3-6', {
  height: 330,
  title: 'Un atespace y un namespace de Kubernetes guardan objetos distintos',
  desc: 'Dos árboles lado a lado. A la izquierda, en la API de Substrate y guardado en Postgres, el atespace lab-c contiene el ActorTemplate ballast-200, el actor b200-1 y el golden tag del template. A la derecha, en Kubernetes, el namespace lab-c contiene el WorkerPool ballast con el label workload: ballast y sus dos pods de trabajo. Una línea punteada une el workerSelector del template con el label del pool, porque la selección del pool usa labels y no revisa el namespace.',
}, f => {
  f.kicker(20, 18, 'API de Substrate, rows en Postgres');
  f.kicker(350, 18, 'Kubernetes, objetos en etcd');
  f.rule(320, 8, 320, 268, { dash: 'dashed' });

  const space = f.box({ x: 20, y: 28, w: 280, h: 44, hue: 'blue', title: 'Atespace lab-c', sub: 'kubectl ate create atespace lab-c' });
  const tmpl = f.box({ x: 50, y: 96, w: 250, h: 58, hue: 'green', align: 'left', title: 'ActorTemplate ballast-200', sub: ['workerSelector:', 'matchLabels workload: ballast'] });
  const actor = f.box({ x: 50, y: 166, w: 250, h: 44, hue: 'green', align: 'left', title: 'Actor b200-1', sub: 'addressed as lab-c/b200-1' });
  const tag = f.box({ x: 50, y: 222, w: 250, h: 44, hue: 'teal', align: 'left', title: 'Tag b9f97b82', titleSize: 12, sub: 'golden tag, por uid del template' });
  [tmpl, actor, tag].forEach(child => f.path(`M34 ${space.y + space.h} V${child.cy} H49`, { style: 'call', head: false }));

  const ns = f.box({ x: 350, y: 28, w: 270, h: 44, hue: 'grey', title: 'Namespace lab-c', sub: 'kubectl create namespace lab-c' });
  const pool = f.box({ x: 380, y: 96, w: 240, h: 58, hue: 'violet', align: 'left', title: 'WorkerPool ballast', sub: ['labels workload: ballast', 'replicas 2, class gvisor'] });
  const podA = f.box({ x: 410, y: 166, w: 210, h: 44, hue: 'violet', align: 'left', titleSize: 11.5, title: 'ballast-65cf95d875-bzgjd', sub: 'worker pod, 2 CPU, 3 GiB' });
  const podB = f.box({ x: 410, y: 222, w: 210, h: 44, hue: 'violet', align: 'left', titleSize: 11.5, title: 'ballast-65cf95d875-f65dl', sub: 'worker pod, 2 CPU, 3 GiB' });
  f.path(`M364 ${ns.y + ns.h} V${pool.cy} H379`, { style: 'call', head: false });
  [podA, podB].forEach(pod => f.path(`M394 ${pool.y + pool.h} V${pod.cy} H409`, { style: 'call', head: false }));

  f.arrow([tmpl.x + tmpl.w, tmpl.cy], [pool.x - 1, pool.cy], { style: 'event' });

  f.text(20, 292, 'La línea punteada es el único vínculo: el selector del template matchea los labels del pool.', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 310, 'Los dos nombres lab-c son iguales porque así los elegimos. Substrate no los compara.', { size: 11, serif: true, hue: 'ink-soft' });
});
