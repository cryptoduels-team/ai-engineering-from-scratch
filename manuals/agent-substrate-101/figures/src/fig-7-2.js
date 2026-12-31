'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const gateway = load(path.join(__dirname, '../../capture/lab/summary/network-x86.json')).model_gateway;
const cost = (side, name) => gateway[side].connection_cost_ms.find(item => item.case === name).median_total_ms;
const fresh = ['agentgateway', 'envoy'].map(side => Math.round(cost(side, 'c1-tls-gw-new-connection-each')));
const reused = ['agentgateway', 'envoy'].map(side => Math.round(cost(side, 'c2-tls-gw-one-connection')));

const xs = [20, 144, 268, 392, 516];
const rows = [
  {
    y: 34,
    decides: 'decide: quién entra, a qué hosts llega un actor, un header inyectado',
    kicker: 'A · el dataplane de Substrate, a tu elección',
    note: 'ate-setup --atenet-dataplane=agentgateway. En reposo: 38 MB en 2 contenedores. Envoy: 91 MB en 5.',
    boxes: [
      { hue: 'olive', title: 'client', sub: 'mTLS client' },
      { hue: 'indigo', title: 'atenet-router', sub: 'agentgateway' },
      { hue: 'green', title: 'actor', sub: 'my-counter-1' },
      { hue: 'indigo', title: 'atenet-egress', sub: 'agentgateway' },
      { hue: 'olive', title: 'host', sub: 'en la policy' },
    ],
  },
  {
    y: 178,
    decides: 'decide: las mismas tres cosas',
    kicker: 'B · el dataplane dentro de la distribución kagent',
    note: 'Los charts de kagent instalan agentgateway v1.7.0 y no tienen opción Envoy. Pasaron por él 98 turnos.',
    boxes: [
      { hue: 'plum', title: 'kagent', sub: 'controller' },
      { hue: 'indigo', title: 'atenet-router', sub: 'agentgateway' },
      { hue: 'green', title: 'actor', sub: 'session-<uuid>' },
      { hue: 'indigo', title: 'atenet-egress', sub: 'agentgateway' },
      { hue: 'plum', title: 'host modelo', sub: 'en la policy' },
    ],
  },
  {
    y: 322,
    decides: 'decide: el modelo, y la key que recibe el provider',
    kicker: 'C · un gateway al que el actor llama vía egress rule',
    note: `Corrió sobre TLS con dos mock models. Una conexión nueva: ${fresh[0]} ms. Una reusada: ${reused[0]} ms.`,
    boxes: [
      { hue: 'green', title: 'actor', sub: 'f-main' },
      { hue: 'indigo', title: 'atenet-egress', sub: 'una regla https' },
      { hue: 'grey', title: 'agentgateway', sub: 'model gateway', dash: 'dashed', strokeWidth: 1.8 },
      { hue: 'plum', title: 'model', sub: 'mock-a, mock-b' },
    ],
  },
];

module.exports = figure('fig-7-2', {
  height: 432,
  title: 'Tres lugares donde agentgateway puede sentarse junto a Substrate',
  desc: `Tres filas. Fila A: agentgateway es el proxy en atenet-router y atenet-egress cuando instalas Substrate con el dataplane agentgateway. Fila B: la distribución kagent instala los mismos dos proxy y no tiene opción Envoy. Fila C: un agentgateway aparte es un model gateway al que el actor llega vía una egress rule, y ese gateway elige el modelo. En nuestra run con dos mock backends, una petición en una conexión TLS interceptada nueva tomó ${fresh[0]} milisegundos en el dataplane agentgateway y ${fresh[1]} en Envoy, y una petición en una conexión reusada tomó ${reused[0]} y ${reused[1]} milisegundos.`,
}, f => {
  for (const row of rows) {
    f.kicker(20, row.y - 10, row.kicker);
    row.boxes.forEach((box, index) => {
      f.box({ x: xs[index], y: row.y, w: 104, h: 46, pad: 6, titleSize: 11.5, ...box });
      if (index < row.boxes.length - 1) f.arrow([xs[index] + 104, row.y + 23], [xs[index + 1] - 1, row.y + 23], { style: 'call' });
    });
    f.text(20, row.y + 68, row.decides, { size: 11.5, weight: 700, hue: row.y > 300 ? 'plum' : 'indigo' });
    f.text(20, row.y + 86, row.note, { size: 11, serif: true, hue: 'ink-soft' });
  }
  f.rule(20, 142, 620, 142, { dash: 'dashed', opacity: 0.5 });
  f.rule(20, 286, 620, 286, { dash: 'dashed', opacity: 0.5 });
});
