'use strict';

const { figure } = require('../../../_shared/figkit.js');

const cards = [
  {
    x: 20, y: 28, state: 'TASK_STATE_COMPLETED', where: 'test-runner, tarea 3d8f7801',
    by: 'decidido por el agente: la suite corrió', byHue: 'blue',
    message: ['1 failed, 11 passed'],
    artifacts: 'artifacts: test-log.txt, summary.json',
  },
  {
    x: 330, y: 28, state: 'TASK_STATE_FAILED', where: 'test-runner, tarea 8ae21dcb',
    by: 'decidido por el agente: no existe ese commit', byHue: 'blue',
    message: ['Commit deadbee does not exist in', 'payments-api.'],
    artifacts: 'artifacts: ninguno',
  },
  {
    x: 20, y: 206, state: 'TASK_STATE_CANCELED', where: 'test-runner, tarea f22ed7af',
    by: 'decidido por el cliente: CancelTask', byHue: 'violet',
    message: ["Canceled at the client's request."],
    artifacts: 'artifacts: test-log.txt, dos chunks',
  },
  {
    x: 330, y: 206, state: 'TASK_STATE_REJECTED', where: 'deployer, tarea 23cf3710',
    by: 'decidido por el agente: su política', byHue: 'blue',
    message: ["Production deploys are outside this agent's", 'policy. Use the release train.'],
    artifacts: 'artifacts: ninguno',
  },
];

const after = [
  { y: 410, call: 'SendMessage, taskId f22ed7af', error: 'UnsupportedOperationError, -32004' },
  { y: 452, call: 'CancelTask, una segunda vez', error: 'TaskNotCancelableError, -32002' },
];

module.exports = figure('fig-task-endings', {
  height: 492,
  title: 'Cuatro formas en que termina una tarea',
  desc: 'Cuatro tarjetas, una por estado terminal del kit. Completed: la tarea 3d8f7801 de test-runner, decidida por el agente porque la suite corrió, status message 1 failed, 11 passed, con test-log.txt y summary.json. Failed: la tarea 8ae21dcb, decidida por el agente porque el commit deadbee no existe, sin artifacts. Canceled: la tarea f22ed7af, decidida por el cliente con CancelTask, con dos chunks de log conservados. Rejected: la tarea 23cf3710 de deployer, rechazada por política, sin artifacts. Abajo, un mensaje a la tarea cancelada recibe UnsupportedOperationError y un segundo cancel recibe TaskNotCancelableError.',
}, f => {
  f.kicker(20, 16, 'Cuatro estados terminales del kit');
  cards.forEach((card, index) => {
    f.beat(index + 1);
    f.box({ x: card.x, y: card.y, w: 290, h: 42, hue: 'amber', double: true, title: card.state, sub: card.where });
    f.text(card.x + 4, card.y + 60, card.by, { size: 11.5, hue: card.byHue });
    f.box({ x: card.x, y: card.y + 70, w: 290, h: 62, hue: 'blue', title: 'status message', titleSize: 11, sub: card.message, align: 'left' });
    f.text(card.x + 4, card.y + 152, card.artifacts, { size: 11.5, hue: 'green' });
  });
  f.beat(5);
  f.rule(20, 384, 620, 384, { hue: 'ink-mute', dash: 'dashed' });
  f.kicker(20, 400, 'Tras el final');
  f.text(140, 400, 'llamadas a la tarea cancelada f22ed7af, desde 10-cancel.http', { size: 11, serif: true, hue: 'ink-soft' });
  after.forEach((row, index) => {
    f.beat(5 + index);
    f.box({ x: 20, y: row.y, w: 250, h: 30, hue: 'violet', title: row.call, titleSize: 11.5 });
    f.arrow([270, row.y + 15], [329, row.y + 15], { style: 'fail' });
    f.box({ x: 330, y: row.y, w: 290, h: 30, hue: 'rose', title: row.error, titleSize: 11.5 });
  });
});
