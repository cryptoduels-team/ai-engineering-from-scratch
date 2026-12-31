'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

const columns = [
  { x: 160, name: 'planner', sub: 'primer mensaje', hue: 'violet' },
  { x: 256, name: 'code-reviewer', sub: 'su pregunta', hue: 'blue' },
  { x: 352, name: 'planner', sub: 'la respuesta', hue: 'violet' },
];
const width = 96;
const rows = [
  ['messageId', true, ['14a03569', '46494a30', '096d3737'], ['acuñado por el remitente', 'en cada mensaje']],
  ['contextId', false, [null, '49c5a238', '49c5a238'], ['acuñado por el servidor,', 'devuelto por el cliente']],
  ['taskId', false, [null, 'e5c95b09', 'e5c95b09'], ['acuñado por el servidor,', 'eco para seguir la tarea']],
  ['role', true, ['ROLE_USER', 'ROLE_AGENT', 'ROLE_USER'], ['la dirección:', 'cliente a servidor: USER']],
  ['parts', true, ['text, raw', 'text', 'text "main"'], ['el remitente, al menos', 'un part']],
];
const optional = [
  ['metadata', ['el remitente:', 'un objeto JSON']],
  ['extensions', ['remitente:', 'URIs de extensión']],
  ['referenceTaskIds', 'remitente: tareas ligadas'],
];
const NOTE_X = 163;
const ROW = 34;
const TOP = 48;

module.exports = figure('fig-message-fields', {
  height: 384,
  title: 'Quién define cada campo de un mensaje',
  desc: 'Una tabla de los ocho campos de Message en tres mensajes de la review en 06-input-required.http, que aparecen una columna a la vez en el orden en que se enviaron. El primer mensaje del planner 14a03569 no tiene contextId ni taskId. La pregunta de code-reviewer 46494a30 porta contextId 49c5a238 y taskId e5c95b09. La respuesta del planner 096d3737 devuelve ambos ids. Los roles son ROLE_USER, ROLE_AGENT y ROLE_USER. metadata, extensions y referenceTaskIds no están definidos en ninguno. Una columna derecha dice quién define cada campo, y una nota final dice que el servidor escribe ambos ids en su copia almacenada del primer mensaje.',
}, f => {
  f.kicker(28, 34, 'campo');
  f.kicker(452, 34, 'quién lo define');
  let y = TOP;
  for (const [field, required, , who] of rows) {
    f.rect(20, y, 600, ROW, { fill: color('paper'), stroke: color('panel-edge') });
    if (required) f.dot(30, y + 17, { r: 3, hue: 'blue' });
    f.text(40, y + 21, field, { size: 12, weight: required ? 700 : undefined });
    who.forEach((line, index) => f.text(452, y + 14 + index * 14, line, { size: 11, serif: true, hue: 'ink-soft' }));
    y += ROW;
  }
  const requiredEnd = y;
  for (const [field, who] of optional) {
    f.rect(20, y, 600, 28, { fill: color('paper'), stroke: color('ink-mute'), dash: 'dashed' });
    f.text(40, y + 18, field, { size: 12, hue: 'ink-mute' });
    f.text(NOTE_X, y + 18, 'sin definir en ninguna captura del kit', { size: 11, serif: true, hue: 'ink-mute' });
    [].concat(who).forEach((line, index) => f.text(452, y + 12 + index * 12, line, { size: 11, serif: true, hue: 'ink-soft' }));
    y += 28;
  }
  for (const column of columns) f.rule(column.x, TOP, column.x, requiredEnd, { hue: 'panel-edge' });
  f.rule(448, TOP, 448, requiredEnd, { hue: 'panel-edge' });
  const noteY = y + 14;
  f.dot(30, noteY + 48, { r: 3, hue: 'blue' });
  f.text(40, noteY + 52, 'REQUIRED en el proto Message', { size: 11, serif: true, hue: 'ink-soft' });

  columns.forEach((column, columnIndex) => {
    f.beat(columnIndex + 1);
    f.rect(column.x, 10, width, 38, { hue: column.hue });
    f.text(column.x + width / 2, 27, column.name, { size: 11.5, weight: 700, anchor: 'middle' });
    f.text(column.x + width / 2, 42, column.sub, { size: 11, serif: true, hue: 'ink-soft', anchor: 'middle' });
    const cx = column.x + width / 2;
    rows.forEach(([, , values], rowIndex) => {
      const value = values[columnIndex];
      const ty = TOP + rowIndex * ROW + 21;
      if (value === null) f.text(cx, ty, 'omitido', { size: 11, serif: true, hue: 'ink-mute', anchor: 'middle' });
      else f.text(cx, ty, value, { size: 11, anchor: 'middle' });
    });
  });

  f.beat(4);
  f.text(20, noteY + 12, 'El servidor escribe contextId 49c5a238 y taskId e5c95b09 en su copia', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, noteY + 27, 'almacenada del primer mensaje, que el planner envió sin ellos.', { size: 11, serif: true, hue: 'ink-soft' });
});
