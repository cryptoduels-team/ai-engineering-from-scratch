'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-4-3', {
  height: 352,
  title: 'Cómo ate-api-server elige un worker para un resume',
  desc: 'Un flujo desde ResumeActor hasta un worker ligado. Todos los workers pasan cinco filtros: registrados y WORKER_STATE_ACTIVE, la clase de sandbox del snapshot, el node que retiene un snapshot local, un runtime que pueda restaurar un snapshot de memoria, y los labels de los selectors. Quedan los workers con espacio para los límites del actor. Sin candidato el resultado es el error no worker has room for the actor. Con candidatos, se muestean dos al azar y el menos cargado se liga en una transacción de Postgres.',
}, f => {
  const start = f.box({ x: 20, y: 20, w: 150, h: 48, hue: 'amber', title: 'ResumeActor', sub: 'actor SUSPENDED' });
  f.kicker(210, 18, 'Seis checks por cada worker');
  const filters = [
    ['registrado y WORKER_STATE_ACTIVE', 'blue'],
    ['clase de sandbox del snapshot', 'violet'],
    ['node de un snapshot local, si existe', 'teal'],
    ['runtime que pueda restaurar la memoria', 'violet'],
    ['labels: workerSelector de template y actor', 'grey'],
    ['espacio para los límites del actor', 'violet'],
  ];
  filters.forEach(([title, hue], index) => {
    f.box({ x: 210, y: 28 + index * 34, w: 410, h: 28, hue, title: `${index + 1}  ${title}`, titleSize: 12, weight: 400, align: 'left' });
  });
  f.arrow(start.right(), [209, start.cy], { style: 'call' });

  const none = f.box({ x: 20, y: 262, w: 230, h: 66, hue: 'rose', dash: 'dashed', title: 'sin candidato', sub: ['no worker has room for the actor', 'el router estaciona la petición'] });
  const pick = f.box({ x: 280, y: 262, w: 160, h: 66, hue: 'blue', title: 'dos al azar', sub: ['el candidato', 'menos cargado gana'] });
  const bind = f.box({ x: 470, y: 262, w: 150, h: 66, hue: 'teal', title: 'bind', sub: ['una transacción', 'en Postgres'] });
  f.path(`M230 227 V244 H${none.cx} V${none.y - 1}`, { style: 'fail' });
  f.text(none.cx - 8, 240, 'ningún worker pasa', { size: 11, serif: true, hue: 'rose', anchor: 'end' });
  f.text(pick.cx + 8, 248, 'los workers que pasan', { size: 11, serif: true, hue: 'ink-soft' });
  f.arrow([pick.cx, 227], [pick.cx, pick.y - 1], { style: 'call' });
  f.arrow(pick.right(), [bind.x - 1, pick.cy], { style: 'write' });
  f.text(bind.cx, 346, 'ACTOR_STATE_RESUMING', { size: 11, hue: 'amber', anchor: 'middle' });
});
