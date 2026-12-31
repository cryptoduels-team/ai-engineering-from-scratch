'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

const history = [
  { slot: 'history[0]', role: 'ROLE_USER', text: 'Review this diff of payments-api. + refunds.diff', one: false },
  { slot: 'history[1]', role: 'ROLE_AGENT', text: 'Which base branch should I compare this diff against?', one: false },
  { slot: 'history[2]', role: 'ROLE_USER', text: 'main', one: false },
  { slot: 'history[3]', role: 'ROLE_AGENT', text: 'Comparing the diff against main', one: true },
];

const tasks = [
  { id: 'f22ed7af', state: 'TASK_STATE_CANCELED', at: '09:00:03.750' },
  { id: '8ae21dcb', state: 'TASK_STATE_FAILED', at: '09:00:03.000' },
  { id: '728ba084', state: 'TASK_STATE_COMPLETED', at: '09:00:02.250' },
  { id: 'd0c28826', state: 'TASK_STATE_COMPLETED', at: '09:00:01.500' },
  { id: '3d8f7801', state: 'TASK_STATE_COMPLETED', at: '09:00:00.750' },
];

const pages = [
  { first: 0, count: 2, title: 'página 1', sub: ['devuelve el cursor 1'], dash: undefined, hue: 'indigo' },
  { first: 2, count: 2, title: 'página 2', sub: ['devuelve el cursor 2'], dash: undefined, hue: 'indigo' },
  { first: 4, count: 1, title: 'no pedida', sub: null, dash: 'dashed', hue: 'grey' },
];

const rowY = index => 44 + index * 24;
const taskY = index => 280 + index * 24;

module.exports = figure('fig-history-and-pages', {
  height: 452,
  title: 'Régimen de historial y páginas de lista',
  desc: 'Arriba: el historial almacenado de la tarea de review e5c95b09, cuatro mensajes de history[0] a history[3], más el status message 2 findings, que nunca es parte del historial. Con historyLength sin definir GetTask devuelve los cuatro mensajes, con historyLength 1 solo history[3], y con historyLength 0 ningún campo history. Abajo: las cinco tareas de test-runner ordenadas por status timestamp, la más reciente primero. ListTasks con pageSize 2 devuelve f22ed7af y 8ae21dcb, luego 728ba084 y d0c28826, y cada página termina con un cursor opaco para la siguiente. La quinta tarea, 3d8f7801, no fue pedida. Ninguna página lleva artifacts ni historial. Una tercera llamada filtra por TASK_STATE_CANCELED sin historyLength y obtiene f22ed7af con su historial completo.',
}, f => {
  f.kicker(20, 16, 'A · historial');
  f.text(126, 16, 'GetTask · tarea de review e5c95b09, guardada por code-reviewer', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(560, 16, 'historyLength', { size: 11, anchor: 'middle', hue: 'ink-mute' });
  f.text(530, 36, 'sin definir', { size: 11, anchor: 'middle', hue: 'ink-soft' });
  f.text(590, 36, '1', { size: 11, anchor: 'middle', hue: 'ink-soft' });
  f.rule(20, 230, 620, 230, { hue: 'ink-mute', dash: 'dashed' });
  f.kicker(20, 250, 'B · páginas');
  f.text(112, 250, 'ListTasks sobre test-runner con pageSize 2 y historyLength 0', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(32, 272, 'id', { size: 11, hue: 'ink-mute' });
  f.text(118, 272, 'state', { size: 11, hue: 'ink-mute' });
  f.text(300, 272, 'status.timestamp', { size: 11, hue: 'ink-mute' });

  f.beat(1);
  history.forEach((row, index) => {
    const y = rowY(index);
    f.rect(20, y, 600, 24, { fill: color('paper'), stroke: color('panel-edge') });
    f.text(30, y + 16, row.slot, { size: 11, hue: 'teal' });
    f.text(104, y + 16, row.role, { size: 11, hue: row.role === 'ROLE_USER' ? 'violet' : 'blue' });
    f.text(184, y + 16, row.text, { size: 11, serif: true });
  });

  f.beat(2);
  f.rect(20, 148, 600, 24, { fill: color('blue-fill'), stroke: color('blue-ink') });
  f.text(30, 164, 'status.message', { size: 11, hue: 'blue' });
  f.text(184, 164, '2 findings, devueltos siempre, nunca en el historial', { size: 11, serif: true });

  f.beat(3);
  f.text(30, 192, 'mensajes de historial devueltos', { size: 11, serif: true, hue: 'ink-soft' });
  history.forEach((row, index) => f.dot(530, rowY(index) + 12, { r: 3.5 }));
  f.dot(530, 160, { r: 3.5 });
  f.text(530, 192, '4', { size: 12, anchor: 'middle', weight: 700 });

  f.beat(4);
  history.forEach((row, index) => { if (row.one) f.dot(590, rowY(index) + 12, { r: 3.5 }); });
  f.dot(590, 160, { r: 3.5 });
  f.text(590, 192, '1', { size: 12, anchor: 'middle', weight: 700 });

  f.beat(5);
  f.text(30, 214, 'historyLength 0, en la tarea d0c28826 de 04-polling.http: la respuesta no tiene campo history alguno', { size: 11, serif: true, hue: 'ink-soft' });

  f.beat(6);
  tasks.forEach((task, index) => {
    const y = taskY(index);
    const missing = index === 4;
    f.rect(20, y, 440, 24, { fill: color('paper'), stroke: color('panel-edge'), dash: missing ? 'dashed' : undefined });
    f.text(32, y + 16, task.id, { size: 11.5, hue: missing ? 'ink-mute' : undefined });
    f.text(118, y + 16, task.state, { size: 11.5, hue: missing ? 'ink-mute' : 'amber' });
    f.text(300, y + 16, task.at, { size: 11.5, hue: missing ? 'ink-mute' : 'teal' });
  });

  pages.forEach((page, index) => {
    f.beat(7 + index);
    f.box({ x: 470, y: taskY(page.first), w: 150, h: page.count * 24, hue: page.hue, dash: page.dash, title: page.title, titleSize: 11.5, sub: page.sub || [] });
  });
  f.text(30, 418, 'totalSize 5 en ambas páginas, y ninguna tarea lleva artifacts ni historial', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(30, 438, 'filtro por TASK_STATE_CANCELED, sin historyLength: f22ed7af con su historial completo, token ""', { size: 11, serif: true, hue: 'ink-soft' });
});
