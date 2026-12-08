'use strict';

const { figure } = require('../../../_shared/figkit.js');

const lanes = [
  { x: 70, w: 96, hue: 'violet', title: 'planner', sub: 'cliente' },
  { x: 250, w: 112, hue: 'blue', title: 'test-runner', sub: 'remoto' },
  { x: 416, w: 100, hue: 'teal', title: 'almacén', sub: 'de test-runner', pad: 8 },
  { x: 514, w: 84, hue: 'indigo', title: 'webhook', sub: '/a2a-events', pad: 8 },
  { x: 600, w: 72, hue: 'grey', title: 'operator', sub: 'persona', pad: 7 },
];

const rows = [
  [0, 1, 'call', 'SendMessage', 'una llamada · tinta sólida', 160],
  [1, 2, 'write', 'tarea guardada', 'una escritura · teal sólida', 333],
  [1, 2, 'state', 'TASK_STATE_WORKING', 'cambio de estado · ámbar discontinuo', 333],
  [1, 0, 'event', 'statusUpdate', 'frame de stream · índigo punteado', 160],
  [1, 3, 'event', 'push POST', 'push · índigo punteado', 333],
  [0, 4, 'effect', 'pide aprobación', 'fuera de A2A · oliva discontinua', 160],
  [1, 0, 'fail', 'TaskNotFoundError', 'un error · rosa discontinuo', 160],
  [1, 0, 'reply', 'resultado de SendMessage', 'una respuesta · tinta discontinua', 160],
];

module.exports = figure('fig-reading-a-sequence', {
  height: 440,
  title: 'Cómo leer una figura de secuencia en este manual',
  desc: 'Cinco líneas de vida: el planner, test-runner, el almacén de tareas de test-runner, un receptor de webhook en /a2a-events y un operator. Ocho filas numeradas muestran cada estilo de flecha una vez: SendMessage como una llamada en tinta sólida, tarea guardada como una escritura en teal sólida, TASK_STATE_WORKING como un cambio de estado en ámbar discontinuo, un frame de stream statusUpdate y un push POST como eventos en índigo punteado, el planner pidiéndole aprobación a un operator como un efecto en oliva discontinua fuera de A2A, TaskNotFoundError como un fallo en rosa discontinuo, y el resultado de SendMessage como una respuesta en tinta discontinua.',
}, f => {
  for (const lane of lanes) {
    f.box({ x: lane.x, y: 8, w: lane.w, h: 40, hue: lane.hue, title: lane.title, sub: lane.sub, titleSize: 12, anchor: 'middle', pad: lane.pad });
    f.lifeline(lane.x, 48, 432);
  }
  rows.forEach(([from, to, style, label, note, labelX], index) => {
    const y = 84 + index * 46;
    f.beat(index + 1);
    f.step(24, y, index + 1);
    const x1 = lanes[from].x;
    const x2 = lanes[to].x;
    f.arrow([x1, y], [x2 + (x2 > x1 ? -1 : 1), y], { style, label, note, labelX });
  });
});
