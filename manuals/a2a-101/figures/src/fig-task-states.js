'use strict';

const { figure } = require('../../../_shared/figkit.js');

const note = (f, x, y, content, anchor) => f.text(x, y, content, { size: 11, serif: true, hue: 'ink-soft', anchor });

module.exports = figure('fig-task-states', {
  height: 448,
  title: 'Los nueve estados de tarea y las transiciones que hace el kit',
  desc: 'Nueve valores de TaskState sin su prefijo TASK_STATE_, y las transiciones que hace el kit en orden de captura. SUBMITTED pasa a WORKING en 05, y WORKING termina en COMPLETED en 03 y 05. SUBMITTED pasa a INPUT_REQUIRED cuando el reviewer pregunta en 06, e INPUT_REQUIRED vuelve a WORKING cuando el cliente responde. WORKING pasa a AUTH_REQUIRED y de vuelta cuando un operator aprueba en 07. SUBMITTED pasa a REJECTED cuando el deployer rechaza producción en 08. WORKING termina en FAILED por un commit faltante en 09, y en CANCELED tras CancelTask en 10. Los cuatro estados terminales tienen bordes dobles y ninguna flecha saliente. UNSPECIFIED, valor 0, se mantiene aparte y nunca lo envía el kit.',
}, f => {
  const auth = f.box({ x: 20, y: 56, w: 140, h: 42, hue: 'amber', dash: 'dashed', title: 'AUTH_REQUIRED', sub: 'valor 8' });
  const submitted = f.box({ x: 20, y: 168, w: 140, h: 42, hue: 'amber', title: 'SUBMITTED', sub: 'valor 1' });
  const working = f.box({ x: 250, y: 168, w: 140, h: 42, hue: 'amber', title: 'WORKING', sub: 'valor 2' });
  const input = f.box({ x: 250, y: 290, w: 140, h: 42, hue: 'amber', dash: 'dashed', title: 'INPUT_REQUIRED', sub: 'valor 6' });
  f.kicker(470, 12, 'Terminales');
  const completed = f.box({ x: 470, y: 20, w: 150, h: 54, hue: 'amber', double: true, title: 'COMPLETED', sub: ['valor 3', 'en 03 05 06 07'] });
  const failed = f.box({ x: 470, y: 92, w: 150, h: 54, hue: 'rose', double: true, title: 'FAILED', sub: ['valor 4', 'sin commit, en 09'] });
  const canceled = f.box({ x: 470, y: 162, w: 150, h: 54, hue: 'rose', double: true, title: 'CANCELED', sub: ['valor 5', 'CancelTask, en 10'] });
  const rejected = f.box({ x: 470, y: 324, w: 150, h: 54, hue: 'rose', double: true, title: 'REJECTED', sub: ['valor 7', 'en 08'] });
  f.box({ x: 20, y: 396, w: 140, h: 42, hue: 'grey', title: 'UNSPECIFIED', sub: 'valor 0, sin usar' });
  note(f, 176, 414, 'Prefijo TASK_STATE_ omitido en todos los nombres.', 'start');
  note(f, 176, 430, 'Borde discontinuo: interrumpida. Borde doble: terminal.', 'start');

  const branch = target => f.path(`M430 ${working.cy} V${target.cy} H${target.x - 1}`, { style: 'state' });

  f.beat(1);
  f.arrow([submitted.x + submitted.w, submitted.cy], [working.x - 1, working.cy], { style: 'state' });
  note(f, 205, 183, 'inicia (05)', 'middle');

  f.beat(2);
  f.path(`M${working.x + working.w} ${working.cy} H430`, { style: 'state', head: false });
  branch(completed);

  f.beat(3);
  f.path(`M90 ${submitted.y + submitted.h} V${input.cy} H${input.x - 1}`, { style: 'state' });
  note(f, 170, input.cy - 6, 'pide una rama (06)', 'middle');

  f.beat(4);
  f.line(320, input.y, 320, working.y + working.h + 1, { style: 'state' });
  note(f, 328, 255, 'el cliente responde (06)', 'start');

  f.beat(5);
  f.path(`M360 ${working.y} V${auth.cy} H${auth.x + auth.w + 1}`, { style: 'state' });
  note(f, 260, auth.cy - 6, 'pide aprobación (07)', 'middle');

  f.beat(6);
  f.path(`M90 ${auth.y + auth.h} V138 H300 V${working.y - 1}`, { style: 'state' });
  note(f, 195, 132, 'el operator aprueba (07)', 'middle');

  f.beat(7);
  f.path(`M50 ${submitted.y + submitted.h} V${rejected.cy} H${rejected.x - 1}`, { style: 'state' });
  note(f, 170, rejected.cy - 6, 'rechaza producción (08)', 'middle');

  f.beat(8);
  branch(failed);

  f.beat(9);
  branch(canceled);
});
