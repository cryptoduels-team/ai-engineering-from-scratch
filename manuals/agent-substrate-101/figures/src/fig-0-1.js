'use strict';

const { figure } = require('../../../_shared/figkit.js');

const lanes = [
  { title: 'client', sub: 'curl', hue: 'olive' },
  { title: 'atenet-router', sub: 'dataplane', hue: 'indigo' },
  { title: 'ate-api-server', sub: 'control plane', hue: 'blue' },
  { title: 'Postgres', sub: 'filas del actor', hue: 'teal' },
  { title: 'worker pod', sub: 'my-counter-1', hue: 'violet' },
  { title: 'otros hosts', sub: 'no-Substrate', hue: 'olive' },];
const cx = index => 60 + index * 104;

const rows = [
  [0, 1, 'call', 'POST /, ate-target-actor', 'una llamada · tinta sólida'],
  [2, 3, 'write', 'worker assignment row', 'escritura duradera · teal sólida'],
  [2, 4, 'state', 'SUSPENDED to RUNNING', 'cambio de estado · ámbar discont.'],
  [1, 4, 'event', 'CONNECT tunnel, port 8443', 'stream · índigo punteado'],
  [4, 5, 'model', 'POST to mock-llm:8080', 'llamada a modelo · ciruela sólida'],
  [4, 5, 'effect', 'GET https://example.org/, 200', 'efecto externo · oliva discont.'],
  [1, 0, 'reply', '200, count 1, 0.36 s', 'respuesta · tinta discont.'],
  [1, 0, 'fail', '503 no worker has room', 'fallo · rosa discont.'],
];

module.exports = figure('fig-0-1', {
  height: 470,
  title: 'Cómo leer una figura de secuencia en este manual',
  desc: 'Seis líneas de vida: el cliente, atenet-router, ate-api-server, Postgres, el worker pod que corre my-counter-1, y otros hosts. Ocho filas numeradas usan los ocho estilos de flecha: POST con el header ate-target-actor como una llamada en tinta sólida, la fila de asignación de worker como una escritura duradera en teal sólido, SUSPENDED to RUNNING como un cambio de estado en ámbar discont., el túnel CONNECT en el puerto 8443 como un stream en índigo punteado, un POST a mock-llm como una llamada a modelo en ciruela sólida, un GET a example.org como un efecto externo en oliva discont., 200 con count 1 en 0.36 s como una respuesta en tinta discont., y 503 no worker has room como un fallo en rosa discont.',
}, f => {
  lanes.forEach((lane, index) => {
    f.box({ x: cx(index), y: 8, w: 100, h: 40, hue: lane.hue, title: lane.title, sub: lane.sub, titleSize: 11, anchor: 'middle', pad: 3 });
    f.lifeline(cx(index), 48, 460);
  });
  rows.forEach(([from, to, style, label, note], index) => {
    const y = 84 + index * 48;
    f.beat(index + 1);
    f.step(16, y, index + 1, { hue: style === 'fail' ? 'rose' : undefined });
    const x1 = cx(from);
    const x2 = cx(to);
    f.arrow([x1, y], [x2 + (x2 > x1 ? -1 : 1), y], { style, label, note });
  });
});
