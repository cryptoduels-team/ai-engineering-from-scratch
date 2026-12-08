'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

const messages = [
  { kicker: 'Llamada 1 · revisa un diff', y: 168, hue: 'violet', title: 'ROLE_USER · 14a03569', sub: 'text y raw refunds.diff, sin ids' },
  { y: 212, hue: 'blue', title: 'ROLE_AGENT · 46494a30', sub: 'pregunta qué rama base usar' },
  { kicker: 'Llamada 2 · responde la pregunta', y: 274, hue: 'violet', title: 'ROLE_USER · 096d3737 · main', sub: 'taskId e5c95b09, contextId 49c5a238' },
  { y: 318, hue: 'blue', title: 'ROLE_AGENT · 8f9ee658', sub: 'Comparando el diff contra main' },
];

module.exports = figure('fig-context-and-tasks', {
  height: 452,
  title: 'Un contexto, dos tareas',
  desc: 'Un árbol. La raíz es el contexto 49c5a238. Su primer hijo es la tarea de review e5c95b09, completada, cuyo historial guarda cuatro mensajes de dos llamadas SendMessage: la petición del planner con el diff y la pregunta del agente, luego la respuesta del planner main portando taskId y contextId y la réplica del agente, seguido del artifact review.json. Su segundo hijo, dibujado discontinuo porque las capturas terminan antes, es una tarea de seguimiento en el mismo contexto cuyo primer mensaje porta contextId 49c5a238 y referenceTaskIds nombrando e5c95b09 y sin taskId.',
}, f => {
  f.rect(190, 12, 260, 46, { fill: color('paper'), stroke: color('ink-mute') });
  f.text(320, 31, 'contexto 49c5a238', { size: 12.5, weight: 700, anchor: 'middle' });
  f.text(320, 48, 'creado por code-reviewer, opaco para ti', { size: 11, serif: true, hue: 'ink-soft', anchor: 'middle' });
  f.path('M320 58 V78 H170 V96', { style: 'call', hue: 'ink-mute', head: false });
  const review = f.box({ x: 20, y: 96, w: 300, h: 50, hue: 'amber', double: true, title: 'tarea e5c95b09 · review', sub: 'TASK_STATE_COMPLETED, status: 2 findings' });
  f.path(`M36 ${review.y + review.h} V399`, { style: 'call', hue: 'ink-mute', head: false });
  f.text(20, 444, 'Violeta: enviado por el planner. Azul: enviado por code-reviewer. Ids acortados a 8 caracteres.', { size: 11, serif: true, hue: 'ink-soft' });

  messages.forEach((message, index) => {
    f.beat(index + 1);
    if (message.kicker) f.kicker(56, message.y - 8, message.kicker);
    f.box({ x: 56, y: message.y, w: 264, h: 38, hue: message.hue, title: message.title, titleSize: 12, sub: message.sub });
    f.path(`M36 ${message.y + 19} H55`, { style: 'call', hue: 'ink-mute', head: false });
  });

  f.beat(5);
  f.kicker(56, 374, 'Resultado');
  f.box({ x: 56, y: 380, w: 264, h: 38, hue: 'green', title: 'artifact review.json', titleSize: 12, sub: 'un text part y un data part' });
  f.path('M36 399 H55', { style: 'call', hue: 'ink-mute', head: false });

  f.beat(6);
  f.path('M320 78 H596 V96', { style: 'call', hue: 'ink-mute', dash: 'dashed', head: false });
  const follow = f.box({ x: 360, y: 96, w: 260, h: 50, hue: 'grey', dash: 'dashed', title: 'una tarea de seguimiento', sub: 'id creado por el servidor' });

  f.beat(7);
  f.kicker(376, 168, 'Su primer mensaje');
  f.path(`M596 ${follow.y + follow.h} V175`, { style: 'call', hue: 'ink-mute', dash: 'dashed', head: false });
  const first = f.box({ x: 376, y: 176, w: 244, h: 66, hue: 'violet', dash: 'dashed', title: 'ROLE_USER · un messageId nuevo', titleSize: 12, sub: ['contextId 49c5a238', 'referenceTaskIds [e5c95b09]', 'sin taskId'] });
  f.path(`M${first.x} ${first.y + 20} H340 V${review.cy} H${review.x + review.w + 1}`, { style: 'call', hue: 'violet' });
  f.text(376, 268, 'Un mensaje con taskId e5c95b09 ahora', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(376, 284, 'falla: la tarea es terminal.', { size: 11, serif: true, hue: 'ink-soft' });
});
