'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const first = load(path.join(__dirname, '../../capture/lab/summary/resume-x86.json')).new_actor_first_call.points.find(p => p.x === 200).seconds;
const firstCall = `${(Math.round(first.median * 100) / 100).toFixed(2)} s`;

const key = [
  '1  ate-api-server crea un actor golden temporal desde el template y lo reanuda.',
  '2  Lo suspende a preferredFidelity y copia el snapshot a un tag publicado.',
  '3  Borra el actor golden. En nuestra run el tag se listó 21 s tras el template.',
  '4  Un actor nuevo registra el snapshot del tag como generación 1 y arranca SUSPENDED.',
  `5  La primera petición restaura el snapshot del tag en un worker: ${firstCall} a 200 MiB.`,
];

module.exports = figure('fig-3-1', {
  height: 318,
  title: 'De ActorTemplate a la primera llamada de un actor nuevo',
  desc: `Dos filas. La fila superior ocurre una vez por template: el template lab-c/ballast-200 lleva a un actor golden temporal, que se suspende y se copia a un golden tag. La fila inferior ocurre por cada actor nuevo: kubectl ate create actor b200-1 crea un actor en ACTOR_STATE_SUSPENDED que apunta al snapshot del tag, y la primera petición lo restaura a ACTOR_STATE_RUNNING en ${firstCall} a 200 MiB, la mediana de ${first.n} actores nuevos.`,
}, f => {
  f.kicker(20, 18, 'Una vez por cada template');
  f.text(620, 18, 'tag listado 21 s tras el template', { size: 11, serif: true, hue: 'ink-soft', anchor: 'end' });
  const tmpl = f.box({ x: 20, y: 28, w: 150, h: 52, hue: 'green', title: 'ActorTemplate', sub: 'lab-c/ballast-200' });
  const golden = f.box({ x: 215, y: 28, w: 180, h: 52, hue: 'green', dash: 'dashed', title: 'actor golden', sub: 'temporal, mismo atespace' });
  const tag = f.box({ x: 440, y: 28, w: 180, h: 52, hue: 'teal', title: 'golden tag', sub: 'SNAPSHOT_OWNER_TAG' });
  f.arrow(tmpl.right(), [golden.x - 1, tmpl.cy], { style: 'call' });
  f.arrow(golden.right(), [tag.x - 1, golden.cy], { style: 'write' });
  f.step(192, 40, 1);
  f.step(417, 40, 2);
  f.step(305, 98, 3);
  f.rule(305, 80, 305, 89, { hue: 'green', dash: 'dashed' });
  f.text(320, 102, 'borrado tras la copia', { size: 11, serif: true, hue: 'ink-soft' });

  f.kicker(20, 128, 'Por cada actor nuevo');
  const create = f.box({ x: 20, y: 138, w: 150, h: 52, hue: 'olive', title: 'create actor', sub: 'kubectl ate, b200-1' });
  const suspended = f.box({ x: 215, y: 138, w: 180, h: 52, hue: 'amber', titleSize: 11.5, title: 'ACTOR_STATE_SUSPENDED', sub: 'gen 1 = snapshot del tag' });
  const running = f.box({ x: 440, y: 138, w: 180, h: 52, hue: 'amber', titleSize: 11.5, title: 'ACTOR_STATE_RUNNING', sub: 'count=1 en la resp.' });
  f.arrow(create.right(), [suspended.x - 1, create.cy], { style: 'call' });
  f.arrow(suspended.right(), [running.x - 1, suspended.cy], { style: 'state' });
  f.step(192, 150, 4);
  f.step(417, 150, 5);
  f.arrow([500, 80], [500, 137], { style: 'reply', label: 'restore lo lee' });

  key.forEach((line, index) => f.text(20, 222 + index * 18, line, { size: 11, serif: true, hue: 'ink-soft' }));
});
