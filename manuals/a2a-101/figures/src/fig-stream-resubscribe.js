'use strict';

const { figure, measure } = require('../../../_shared/figkit.js');

const lanes = [
  { x: 96, title: 'planner', sub: 'agente cliente', hue: 'violet' },
  { x: 338, title: 'test-runner', sub: 'localhost:41241', hue: 'blue' },
  { x: 572, title: 'almacén', sub: ['dentro de', 'test-runner'], hue: 'teal' },
];

const rows = [
  [1, 0, 1, 'call', 'SendStreamingMessage', 'corre la suite completa en 9f3c2e1'],
  [2, 1, 0, 'event', 'frame 1 · task SUBMITTED', 'tarea 25239d4c'],
  [2, 1, 0, 'event', 'frame 2 · statusUpdate WORKING', null],
  [3, 1, 0, 'event', 'frame 3 · artifactUpdate', 'test_suite_01, nombre test-log.txt'],
  [3, 1, 0, 'event', 'frame 4 · artifactUpdate', 'test_suite_02, append: true'],
  [4, 'closed'],
  [5, 1, 2, 'write', 'append test_suite_03', 'no hay ningún stream abierto'],
  [5, 1, 2, 'write', 'append test_suite_04', 'nadie recibe un frame'],
  [6, 0, 1, 'call', 'SubscribeToTask 25239d4c', null],
  [6, 2, 1, 'reply', 'tarea almacenada', 'log parts 01 a 04 hasta ahora'],
  [7, 1, 0, 'event', 'frame 1 · task WORKING', 'snapshot: test-log.txt, 4 parts'],
  [8, 1, 0, 'event', 'frames 2 a 5 · artifactUpdate', 'test_suite_05 a 08, lastChunk en 08'],
  [8, 1, 0, 'event', 'frame 6 · statusUpdate COMPLETED', '96 passed, y el stream cierra'],
  [9, 0, 1, 'call', 'SubscribeToTask 25239d4c', 'otra vez, tras el final'],
  [9, 1, 0, 'fail', '-32004 UnsupportedOperationError', 'la tarea está en TASK_STATE_COMPLETED'],
];

const STEP = 40;
const TOP = 82;
const height = TOP + rows.length * STEP + 4;

module.exports = figure('fig-stream-resubscribe', {
  height,
  title: 'Un stream caído y su resuscripción',
  desc: 'Tres líneas de vida: el planner, test-runner y su almacén de tareas. El planner abre SendStreamingMessage y recibe cuatro frames: la tarea en TASK_STATE_SUBMITTED, el status de working y dos chunks artifactUpdate de test-log.txt. Luego el planner cierra la conexión. test-runner añade los chunks 03 y 04 a la tarea almacenada mientras no hay ningún stream abierto, así que ningún cliente los ve. El planner llama SubscribeToTask, test-runner lee la tarea almacenada, y el primer frame es un snapshot del Task cuyo test-log.txt ya guarda cuatro parts. Los frames 2 a 5 llevan los chunks 05 a 08, el frame 6 el status de completed, y el stream cierra. Un segundo SubscribeToTask sobre la tarea terminada falla con -32004 UnsupportedOperationError.',
}, f => {
  const width = lane => Math.ceil(Math.max(measure(lane.title, 12), ...[].concat(lane.sub).map(line => measure(line, 11, true))) + 24);
  for (const lane of lanes) {
    f.box({ x: lane.x, y: 10, w: width(lane), h: 54, hue: lane.hue, title: lane.title, sub: lane.sub, titleSize: 12, anchor: 'middle' });
    f.lifeline(lane.x, 64, height - 8);
  }
  let step = 0;
  rows.forEach((row, index) => {
    const y = TOP + index * STEP;
    f.beat(row[0]);
    if (row[1] === 'closed') {
      const x = lanes[0].x;
      f.rule(x - 30, y, x + 30, y, { hue: 'rose', width: 2 });
      f.text(x + 38, y + 4, 'el cliente cierra la conexión', { size: 11, serif: true, hue: 'rose', weight: 700 });
      return;
    }
    const [, from, to, style, label, note] = row;
    step += 1;
    f.step(24, y, step);
    const x1 = lanes[from].x;
    const x2 = lanes[to].x;
    f.arrow([x1, y], [x2 + (x2 > x1 ? -1 : 1), y], { style, label, note: note || undefined, labelX: (x1 + x2) / 2 });
  });
});
