'use strict';

const { figure } = require('../../../_shared/figkit.js');

const rows = [
  [['la pausa'], ['un interrupt', 'action_requests para todas', 'blue'], ['un interrupt por llamada', 'type tool_approval, un schema', 'blue']],
  [['el resume'], ['una lista de decisiones', 'en el orden de las llamadas', 'blue'], ['un mapa de id a decisión', 'verificado por response_schema', 'blue']],
  [['una edición a', 'otra herramienta'], ['delete_file corrió', 'B3, 3 de 3 ejecuciones', 'rose'], ['ValidationError', 'P3, nada corrió, 3 de 3', 'blue']],
  [['un middleware', 'salta a tools'], ['la tool corrió igual', 'J1, J2, J3, 3 de 3 ejecuciones', 'rose'], ['la revisión aguantó', 'J4, J5, nada corrió', 'blue']],
];

module.exports = figure('fig-6-5', {
  height: 318,
  title: 'Modo batched y modo por llamada',
  desc: 'Una tabla de cuatro filas y dos columnas, el modo batched a la izquierda y el modo por llamada a la derecha. La pausa: un interrupt con action_requests para todas las llamadas, contra un interrupt por llamada de type tool_approval con un schema. El resume: una lista de decisiones en el orden de las llamadas, contra un mapa de interrupt id a decisión verificado por response_schema. Una edición a otra herramienta: en el caso batched B3 delete_file corrió en 3 de 3 ejecuciones, y en el caso por llamada P3 un ValidationError significó que nada corrió. Un middleware que salta a tools: en los casos batched J1 a J3 la herramienta corrió igual, y en los casos por llamada J4 y J5 la revisión aguantó.',
}, f => {
  f.kicker(188, 20, 'batched');
  f.kicker(408, 20, 'por llamada');
  rows.forEach(([label, left, right], i) => {
    const y = 34 + i * 70;
    label.forEach((line, k) => f.text(20, y + 22 + k * 15 - (label.length - 1) * 7, line, { size: 11.5, weight: 700, max: 160 }));
    f.box({ x: 188, y, w: 208, h: 50, hue: left[2], title: left[0], sub: left[1], align: 'left', titleSize: 12 });
    f.box({ x: 408, y, w: 212, h: 50, hue: right[2], title: right[0], sub: right[1], align: 'left', titleSize: 12 });
  });
  f.text(20, 312, 'Las filas 1 y 2 son del kit de captura. Las filas 3 y 4 son ejecuciones de lab en el guest servidor x86.', { size: 11, serif: true, hue: 'ink-soft' });
});
