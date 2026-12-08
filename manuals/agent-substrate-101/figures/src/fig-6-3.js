'use strict';

const fs = require('fs');
const path = require('path');
const { figure } = require('../../../_shared/figkit.js');

const out = fs.readFileSync(path.join(__dirname, '../../capture/lab/K-kagent/session1/turn5-egress.out'), 'utf8');
const address = /Name:\s+mock-llm\.kagent\.svc\.cluster\.local\s+Address:\s+([0-9.]+)/.exec(out)[1];

const rows = [
  { name: ['fuera del host', 'example.com'], relay: ['NXDOMAIN', 'ninguna regla lo lista', 'rose'], gateway: null },
  { name: ['API de Kubernetes', 'kubernetes.default.svc.cluster.local'], relay: ['NXDOMAIN', 'ninguna regla lo lista', 'rose'], gateway: null },
  { name: ['nombre completo de Service', 'mock-llm.kagent.svc.cluster.local'], relay: [address, 'la regla lo lista', 'violet'], gateway: ['200', 'Host está en la policy', 'indigo'] },
  { name: ['nombre corto de Service', 'mock-llm.kagent'], relay: [address, 'de la search list', 'violet'], gateway: ['403 Forbidden', 'Host mock-llm.kagent:8080', 'rose'] },
];

module.exports = figure('fig-6-3', {
  height: 280,
  title: 'Cuatro nombres desde un actor kagent',
  desc: `Cuatro filas muestran un nombre que pidió el actor, la respuesta del DNS relay, y la respuesta de atenet-egress. example.com y el nombre de la API de Kubernetes reciben NXDOMAIN del relay y nunca llegan al gateway. El nombre completo de Service mock-llm.kagent.svc.cluster.local resuelve a ${address} y el gateway devuelve 200. El nombre corto mock-llm.kagent también resuelve a ${address}, porque la search list agrega el sufijo, y el gateway devuelve 403 porque el header Host es mock-llm.kagent:8080.`,
}, f => {
  f.kicker(12, 18, 'Lo que pide el actor');
  f.kicker(272, 18, 'DNS relay');
  f.kicker(452, 18, 'atenet-egress');
  rows.forEach((row, index) => {
    const y = 28 + index * 62;
    f.box({ x: 12, y, w: 240, h: 48, hue: 'green', title: row.name[0], sub: row.name[1], titleSize: 11.5 });
    f.box({ x: 272, y, w: 160, h: 48, hue: row.relay[2], title: row.relay[0], sub: row.relay[1], titleSize: 11.5 });
    f.arrow([252, y + 24], [271, y + 24], { style: row.relay[2] === 'rose' ? 'fail' : 'call' });
    if (row.gateway) {
      f.box({ x: 452, y, w: 176, h: 48, hue: row.gateway[2], title: row.gateway[0], sub: row.gateway[1], titleSize: 11.5 });
      f.arrow([432, y + 24], [451, y + 24], { style: row.gateway[2] === 'rose' ? 'fail' : 'call' });
    } else {
      f.box({ x: 452, y, w: 176, h: 48, hue: 'grey', dash: 'dashed', title: 'no alcanzado', sub: 'no se abre conexión', titleSize: 11.5, weight: 400 });
    }
  });
});
