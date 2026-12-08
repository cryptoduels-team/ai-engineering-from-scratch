'use strict';

const { figure } = require('../../../_shared/figkit.js');

const lanes = [
  { x: 100, w: 150, title: 'cliente', sub: 'cliente A2A', hue: 'violet' },
  { x: 430, w: 210, title: 'Research Assistant Agent', sub: 'la tarjeta de muestra §4.6.1', hue: 'blue' },
];

const rows = [
  { y: 84, from: 0, to: 1, style: 'call', label: 'GET /.well-known/agent-card.json', note: 'el cliente lee capabilities.extensions' },
  { y: 128, from: 1, to: 0, style: 'reply', label: 'tarjeta: capabilities.extensions', note: 'citations/v1 y geolocation/v1' },
  { y: 172, from: 0, to: 1, style: 'call', label: 'POST /message:send', note: 'A2A-Extensions: geolocation/v1', extra: 'metadata con clave la URI: latitude, longitude' },
  { y: 232, from: 1, to: 0, style: 'reply', label: '200 OK, A2A-Extensions devuelto', note: 'la guía dice SHOULD, y los SDKs difieren' },
  { y: 276, from: 0, to: 1, style: 'call', label: 'POST /message:send, sin A2A-Extensions', note: 'cuando la tarjeta marca la extensión como requerida' },
  { y: 320, from: 1, to: 0, style: 'fail', label: 'ExtensionSupportRequiredError', note: '-32008, HTTP 400, FAILED_PRECONDITION' },
];

module.exports = figure('fig-extension-activation', {
  height: 372,
  title: 'Activar una extensión, y el error cuando falta una requerida',
  desc: 'Una secuencia con dos líneas de vida: un cliente y el Research Assistant Agent de la tarjeta de muestra de la sección 4.6.1 de la especificación. El cliente obtiene la tarjeta y lee dos extensiones en capabilities.extensions: https://standards.org/extensions/citations/v1 y https://example.com/extensions/geolocation/v1. Envía un mensaje con el header A2A-Extensions nombrando la extensión de geolocation y con latitude y longitude en metadata bajo esa URI. El agente responde 200 y devuelve el header, lo que la guía de extensiones recomienda y los SDKs hacen a su manera. Un segundo mensaje sin el header recibe ExtensionSupportRequiredError, código -32008, cuando la tarjeta marca la extensión como requerida.',
}, f => {
  for (const lane of lanes) {
    f.box({ x: lane.x, y: 8, w: lane.w, h: 38, hue: lane.hue, title: lane.title, sub: lane.sub, anchor: 'middle' });
    f.lifeline(lane.x, 46, 360);
  }
  rows.forEach((row, index) => {
    f.beat(index + 1);
    f.step(24, row.y, index + 1);
    const x1 = lanes[row.from].x;
    const x2 = lanes[row.to].x;
    const labelX = (x1 + x2) / 2;
    f.arrow([x1, row.y], [x2 + (x2 > x1 ? -1 : 1), row.y], { style: row.style, label: row.label, note: row.note, labelX });
    if (row.extra) f.text(labelX, row.y + 30, row.extra, { size: 11, serif: true, hue: 'ink-soft', anchor: 'middle', knock: true });
  });
});
