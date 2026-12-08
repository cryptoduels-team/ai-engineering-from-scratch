'use strict';

const { figure } = require('../../../_shared/figkit.js');

const lanes = [
  { x: 84, name: 'client', hue: 'olive' },
  { x: 242, name: 'gateway', hue: 'blue' },
  { x: 400, name: 'prefill', sub: 'bootstrap :8998', hue: 'blue' },
  { x: 558, name: 'decode', hue: 'blue' },
];

const rows = [
  [0, 1, 'call', 'POST /generate', null],
  [1, 2, 'call', 'request + bootstrap_room', 'un número aleatorio de 63 bits'],
  [1, 3, 'call', 'misma petición, misma room', 'mandada al mismo tiempo'],
  [3, 2, 'call', '/route, luego direcciones de slots', 'decode reserva los slots de KV primero'],
  [2, 3, 'write', 'páginas de KV por RDMA write', 'tras el forward pass de prefill'],
  [3, 0, 'event', 'stream de tokens', 'decode sirve al cliente'],
];

module.exports = figure('fig-6-3', {
  height: 380,
  title: 'Una petición disagregada',
  desc: 'Cuatro líneas de vida: client, gateway, servidor de prefill con su bootstrap server en el puerto 8998, y servidor de decode. El cliente envía una petición al gateway. El gateway la manda con un bootstrap room a prefill y a decode al mismo tiempo. Decode busca el rank de prefill y manda las direcciones de los slots de KV reservados. Prefill corre su forward pass y escribe las páginas de KV en esos slots por RDMA. Decode manda los tokens en stream al cliente.',
}, f => {
  for (const lane of lanes) {
    f.box({ x: lane.x, y: 10, w: 132, h: lane.sub ? 44 : 30, hue: lane.hue, title: lane.name, sub: lane.sub ? [lane.sub] : undefined, anchor: 'middle' });
    f.lifeline(lane.x, lane.sub ? 54 : 40, 370);
  }
  rows.forEach(([from, to, style, label, note], index) => {
    const y = 92 + index * 48;
    f.beat(index + 1);
    f.step(16, y, index + 1);
    const x1 = lanes[from].x;
    const x2 = lanes[to].x;
    f.arrow([x1, y], [x2 + (x2 > x1 ? -1 : 1), y], { style, label, note, labelX: (x1 + x2) / 2 });
  });
});
