'use strict';

const { figure } = require('../../../_shared/figkit.js');

const lanes = [
  { x: 20, name: 'curl adentro', hue: 'blue' },
  { x: 145, name: 'proxy :3128', hue: 'indigo' },
  { x: 270, name: 'sandboxd', hue: 'blue' },
  { x: 395, name: 'política', hue: 'teal' },
  { x: 520, name: 'example.com', hue: 'grey' },
];
const cx = index => lanes[index].x + 55;
const rows = [
  [0, 1, 'call', 'CONNECT example.com:443', 'HTTPS_PROXY en el entorno'],
  [1, 2, 'call', 'op(net:connect:tcp, example.com:443)', null],
  [2, 3, 'call', 'match rules for sandbox:m101-policy', null],
  [3, 2, 'reply', 'no applicable policies', null],
  [2, 1, 'fail', 'No matching allow rule (default deny)', null],
  [1, 0, 'fail', 'HTTP/1.1 403 Forbidden, 90 bytes', 'dentro del TLS, bajo la CA del proxy'],
  [2, 3, 'write', 'log: blocked example.com:443 forward', null],
  [2, 3, 'write', 'policy allow network --sandbox m101-policy', 'rule <uuid> example.com [tcp]'],
  [0, 1, 'call', 'CONNECT example.com:443', null],
  [2, 1, 'reply', 'allowed, forward-bypass', null],
  [1, 4, 'call', 'TLS tunnel, no inspection', 'HTTP/1.0 200 Connection established'],
  [4, 0, 'reply', 'HTTP/2 200, server: cloudflare', null],
  [2, 3, 'write', 'log: allowed example.com:443 forward-bypass', null],
];

module.exports = figure('fig-3-4', {
  height: 640,
  title: 'Una petición bloqueada y otra permitida a example.com',
  desc: 'Cinco líneas de vida: curl dentro de m101-policy, el proxy de forward en gateway.docker.internal:3128, sandboxd con su autorizador, el almacén de políticas y example.com. El primer CONNECT lo revisa sandboxd, no encuentra política aplicable, y el proxy responde 403 Forbidden dentro de la sesión TLS con un mensaje de aprobación de 90 bytes, luego registra el host como bloqueado con proxy type forward. Se escribe una regla allow para example.com en el scope de la sandbox. El segundo CONNECT se permite como forward-bypass, el proxy abre un túnel sin inspección, example.com responde HTTP/2 200 y el host queda registrado como permitido.',
}, f => {
  for (const lane of lanes) {
    f.box({ x: lane.x, y: 10, w: 110, h: 30, hue: lane.hue, title: lane.name, titleSize: 11, anchor: undefined });
    f.lifeline(lane.x + 55, 40, 628);
  }
  rows.forEach(([from, to, style, label, note], index) => {
    const y = 76 + index * 43;
    f.beat(index + 1);
    f.step(24, y, index + 1, { hue: style === 'fail' ? 'rose' : undefined });
    const x1 = cx(from);
    const x2 = cx(to);
    const labelX = from === 0 || to === 0 ? Math.max((x1 + x2) / 2, 192) : (x1 + x2) / 2;
    f.arrow([x1, y], [x2 + (x2 > x1 ? -1 : 1), y], { style, label, note, labelX });
  });
});
