'use strict';

const { figure } = require('../../../_shared/figkit.js');

const lanes = [
  { x: 84, name: 'platform team', sub: 'fuera de A2A', hue: 'grey' },
  { x: 262, name: 'planner', sub: 'cliente', hue: 'violet' },
  { x: 548, name: 'deployer', sub: 'puerto 41243', hue: 'blue' },
];
const rows = [
  [1, 2, 'call', 'GET /.well-known/agent-card.json', null],
  [2, 1, 'reply', 'tarjeta pública', 'extendedAgentCard: true, esquema bearer'],
  [1, 2, 'call', 'GetExtendedAgentCard', 'sin header Authorization'],
  [2, 1, 'fail', 'HTTP 401 Unauthorized', 'WWW-Authenticate: Bearer realm="deployer"'],
  [0, 1, 'effect', 'bearer token', 'emitido fuera de A2A'],
  [1, 2, 'call', 'GetExtendedAgentCard', 'Authorization: Bearer dpl_test_7c1e4b'],
  [2, 1, 'reply', 'tarjeta extendida', 'skills deploy y rollback, sin firmar'],
];

module.exports = figure('fig-extended-card', {
  height: 420,
  title: 'Ganar la tarjeta extendida',
  desc: 'Tres líneas de vida: el platform team fuera de A2A, el planner y el deployer. Siete pasos aparecen en orden. El planner lee la tarjeta pública, que declara extendedAgentCard en true y un esquema bearer. Llama a GetExtendedAgentCard sin header Authorization y recibe HTTP 401 con WWW-Authenticate: Bearer realm="deployer". El platform team emite un bearer token fuera de A2A. El planner llama de nuevo con el token y recibe la tarjeta extendida, cuyas skills son deploy y rollback y que no lleva firma.',
}, f => {
  for (const lane of lanes) {
    f.box({ x: lane.x, y: 10, w: 132, h: 40, hue: lane.hue, title: lane.name, titleSize: 12, sub: lane.sub, anchor: 'middle' });
    f.lifeline(lane.x, 50, 408);
  }
  rows.forEach(([from, to, style, label, note], index) => {
    const y = 84 + index * 48;
    f.beat(index + 1);
    f.step(20, y, index + 1);
    const x1 = lanes[from].x;
    const x2 = lanes[to].x;
    f.arrow([x1, y], [x2 + (x2 > x1 ? -1 : 1), y], { style, label, note, labelX: (x1 + x2) / 2 });
  });
});
