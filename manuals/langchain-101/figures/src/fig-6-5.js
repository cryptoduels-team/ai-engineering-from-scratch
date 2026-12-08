'use strict';

const { figure } = require('../../../_shared/figkit.js');

const rows = [
  [['la pausa'], ['un interrupt', 'action_requests para todas', 'blue'], ['un interrupt por call', 'type tool_approval, un schema', 'blue']],
  [['el resume'], ['una lista de decisiones', 'en el orden de las calls', 'blue'], ['un mapa de id a decisión', 'verificado por response_schema', 'blue']],
  [['una edición a', 'otra herramienta'], ['delete_file corrió', 'B3, 3 de 3 runs', 'rose'], ['ValidationError', 'P3, nada corrió, 3 de 3', 'blue']],
  [['un middleware', 'salta a tools'], ['la tool corrió igual', 'J1, J2, J3, 3 de 3 runs', 'rose'], ['la revisión aguantó', 'J4, J5, nada corrió', 'blue']],
];

module.exports = figure('fig-6-5', {
  height: 318,
  title: 'Modo batched y modo por call',
  desc: 'Una tabla de cuatro filas y dos columnas, el modo batched a la izquierda y el modo por call a la derecha. La pausa: un interrupt con action_requests para todas las calls, contra un interrupt por call de type tool_approval con un schema. El resume: una lista de decisiones en el orden de las calls, contra un mapa de interrupt id a decisión verificado por response_schema. Una edición a otra herramienta: en el caso batched B3 delete_file corrió en 3 de 3 runs, y en el caso por call P3 un ValidationError significó que nada corrió. Un middleware que salta a tools: en los casos batched J1 a J3 la herramienta corrió igual, y en los casos por call J4 y J5 la revisión aguantó.',
}, f => {
  f.kicker(188, 20, 'batched');
  f.kicker(408, 20, 'por call');
  rows.forEach(([label, left, right], i) => {
    const y = 34 + i * 70;
    label.forEach((line, k) => f.text(20, y + 22 + k * 15 - (label.length - 1) * 7, line, { size: 11.5, weight: 700, max: 160 }));
    f.box({ x: 188, y, w: 208, h: 50, hue: left[2], title: left[0], sub: left[1], align: 'left', titleSize: 12 });
    f.box({ x: 408, y, w: 212, h: 50, hue: right[2], title: right[0], sub: right[1], align: 'left', titleSize: 12 });
  });
  f.text(20, 312, 'Las filas 1 y 2 son del capture kit. Las filas 3 y 4 son runs de lab en el guest servidor x86.', { size: 11, serif: true, hue: 'ink-soft' });
});
