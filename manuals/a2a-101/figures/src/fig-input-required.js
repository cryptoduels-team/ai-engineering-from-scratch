'use strict';

const { figure } = require('../../../_shared/figkit.js');

const lanes = [
  { x: 100, title: 'planner', sub: 'agente cliente', hue: 'violet' },
  { x: 350, title: 'code-reviewer', sub: 'agente remoto', hue: 'blue' },
  { x: 556, title: 'tarea e5c95b09', sub: 'registro almacenado', hue: 'teal' },
];

const rows = [
  [0, 1, 'call', 'SendMessage', 'text y refunds.diff, sin taskId'],
  [1, 2, 'state', 'TASK_STATE_INPUT_REQUIRED', 'pregunta: ¿qué rama base?'],
  [1, 0, 'reply', 'task, TASK_STATE_INPUT_REQUIRED', 'la llamada bloqueante retorna aquí'],
  [0, 1, 'call', 'SendMessage: main', 'taskId e5c95b09, contextId 49c5a238'],
  [1, 2, 'write', 'history: pregunta, main', 'la pregunta sale del status'],
  [1, 2, 'state', 'TASK_STATE_WORKING', 'Comparando el diff contra main'],
  [1, 2, 'write', 'artifact review.json', 'un text part y un data part'],
  [1, 2, 'state', 'TASK_STATE_COMPLETED', 'status message: 2 findings'],
  [1, 0, 'reply', 'task, TASK_STATE_COMPLETED', 'review.json, cuatro mensajes de historial'],
];

module.exports = figure('fig-input-required', {
  height: 468,
  title: 'La pregunta de review y su respuesta',
  desc: 'Una secuencia con tres líneas de vida: el planner, el agente code-reviewer y la tarea almacenada e5c95b09. El planner envía un diff sin id de tarea. El reviewer mueve la tarea a TASK_STATE_INPUT_REQUIRED con la pregunta de qué rama base usar, y la llamada bloqueante retorna la tarea. El planner envía main con los mismos ids de tarea y contexto. El reviewer mueve la pregunta al historial, trabaja, añade el artifact review.json, completa la tarea y la retorna con cuatro mensajes de historial.',
}, f => {
  for (const lane of lanes) {
    f.box({ x: lane.x, y: 8, w: 150, h: 38, hue: lane.hue, title: lane.title, sub: lane.sub, anchor: 'middle' });
    f.lifeline(lane.x, 46, 456);
  }
  rows.forEach(([from, to, style, label, note], index) => {
    const y = 84 + index * 44;
    f.beat(index + 1);
    f.step(24, y, index + 1);
    const x1 = lanes[from].x;
    const x2 = lanes[to].x;
    f.arrow([x1, y], [x2 + (x2 > x1 ? -1 : 1), y], { style, label, note, labelX: (x1 + x2) / 2 });
  });
});
