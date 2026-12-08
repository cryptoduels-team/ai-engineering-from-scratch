'use strict';

const { figure } = require('../../../_shared/figkit.js');

const lanes = [
  { x: 90, w: 136, title: 'planner', sub: 'agente cliente', hue: 'violet' },
  { x: 320, w: 136, title: 'test-runner', sub: 'localhost:41241', hue: 'blue' },
  { x: 560, w: 150, title: 'recibe webhooks', sub: ':41250/a2a-events', hue: 'violet' },
];

const rows = [
  [1, 0, 1, 'call', 'SendMessage', 'returnImmediately, config de push'],
  [2, 1, 0, 'reply', 'task d7d3dceb SUBMITTED', 'la llamada retorna al instante'],
  [3, 1, 2, 'event', 'POST statusUpdate WORKING', 'Authorization: Bearer hook_secret_91d2'],
  [4, 1, 2, 'event', '5 POSTs · artifactUpdate', 'cinco chunks de test-log.txt'],
  [5, 1, 2, 'event', 'POST artifactUpdate', 'summary.json, un data part'],
  [6, 1, 2, 'event', 'POST statusUpdate COMPLETED', '1 failed, 11 passed'],
  [7, 2, 1, 'reply', '204 No Content', 'la respuesta a cada POST'],
  [8, 0, 1, 'call', 'ListTaskPushNotificationConfigs', 'enviado tras terminar la tarea'],
  [8, 1, 0, 'reply', 'una config, id 92c697ef', 'el id que asignó el servidor'],
  [9, 0, 1, 'call', 'GetTaskPushNotificationConfig', 'taskId e id'],
  [9, 1, 0, 'reply', 'la misma config', null],
  [10, 0, 1, 'call', 'DeleteTaskPushNotificationConfig', null],
  [10, 1, 0, 'reply', 'result: {}', 'no más POSTs para esta config'],
];

const STEP = 40;
const TOP = 86;
const height = TOP + rows.length * STEP + 4;

module.exports = figure('fig-push-webhook', {
  height,
  title: 'Un webhook para una corrida de tests',
  desc: 'Tres líneas de vida: el planner, test-runner y el receptor de webhook del planner en el puerto 41250. El planner envía SendMessage con returnImmediately y una configuración de push, y recibe la tarea en TASK_STATE_SUBMITTED al instante. Luego test-runner publica ocho notificaciones al receptor: el status de working con un header Authorization Bearer, cinco chunks artifactUpdate de test-log.txt, el artifact summary.json y el status de completed. El receptor responde cada POST con 204 No Content. Después de que la tarea terminó, el planner lista, lee y elimina la configuración de push, cuyo id asignado por el servidor es 92c697ef.',
}, f => {
  for (const lane of lanes) {
    f.box({ x: lane.x, y: 10, w: lane.w, h: 40, hue: lane.hue, title: lane.title, sub: lane.sub, titleSize: 12, anchor: 'middle' });
    f.lifeline(lane.x, 50, height - 8);
  }
  rows.forEach(([beat, from, to, style, label, note], index) => {
    const y = TOP + index * STEP;
    f.beat(beat);
    f.step(24, y, index + 1);
    const x1 = lanes[from].x;
    const x2 = lanes[to].x;
    f.arrow([x1, y], [x2 + (x2 > x1 ? -1 : 1), y], { style, label, note: note || undefined, labelX: (x1 + x2) / 2 });
  });
});
