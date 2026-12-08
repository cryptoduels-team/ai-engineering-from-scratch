'use strict';

const { figure } = require('../../../_shared/figkit.js');

const lanes = [
  { title: 'sbx', sub: 'CLI', hue: 'blue' },
  { title: 'sandboxd', sub: 'daemon local', hue: 'blue' },
  { title: 'política', sub: 'policy store', hue: 'teal' },
  { title: 'sandbox VM', sub: 'el guest', hue: 'blue' },
  { title: 'proxy :3128', sub: 'en el host', hue: 'indigo' },
  { title: 'example.com', sub: 'afuera', hue: 'grey' },
  { title: 'Model Runner', sub: ':12434', hue: 'plum' },
];
const cx = index => 52 + index * 89;

const rows = [
  [3, 4, 'call', 'CONNECT example.com:443', 'una llamada · tinta sólida'],
  [4, 3, 'fail', '403 Forbidden', 'un fallo · rosa discont.'],
  [0, 1, 'call', 'allow network', 'una llamada · tinta sólida'],
  [1, 2, 'write', 'example.com [tcp]', 'escritura duradera · teal sólido'],
  [1, 0, 'reply', 'Rule added', 'respuesta · tinta discont.'],
  [3, 4, 'call', 'CONNECT example.com:443', 'la misma llamada, ahora permitida'],
  [4, 5, 'effect', 'tunnel to :443', 'efecto externo · oliva discont.'],
  [3, 6, 'model', 'POST chat/completions', 'llamada a modelo · ciruela sólida'],
  [6, 3, 'event', 'chat.completion.chunk', 'stream · índigo punteado'],
  [1, 3, 'state', 'running to stopped', 'cambio de estado · ámbar discont.'],
];

module.exports = figure('fig-0-1', {
  height: 540,
  title: 'Cómo leer una figura de secuencia en este manual',
  desc: 'Siete líneas de vida: la CLI de sbx, el daemon sandboxd, el almacén de política local, una sandbox VM, el proxy del host en el puerto 3128, example.com y Docker Model Runner en el puerto 12434. Diez filas numeradas usan los ocho estilos de flecha: un CONNECT a example.com:443 como llamada en tinta sólida, 403 Forbidden como fallo en rosa discontinua, sbx policy allow network como llamada, la regla example.com [tcp] como escritura duradera en teal sólido, Rule added como respuesta en tinta discontinua, el segundo CONNECT, el túnel a example.com como efecto externo en oliva discontinua, POST chat/completions como llamada a modelo en ciruela sólida, chat.completion.chunk como stream en índigo punteado y running to stopped como cambio de estado en ámbar discontinuo.',
}, f => {
  lanes.forEach((lane, index) => {
    f.box({ x: cx(index), y: 8, w: 86, h: 40, hue: lane.hue, title: lane.title, sub: lane.sub, titleSize: 11, anchor: 'middle', pad: 3 });
    f.lifeline(cx(index), 48, 532);
  });
  rows.forEach(([from, to, style, label, note], index) => {
    const y = 84 + index * 46;
    f.beat(index + 1);
    f.step(16, y, index + 1, { hue: style === 'fail' ? 'rose' : undefined });
    const x1 = cx(from);
    const x2 = cx(to);
    f.arrow([x1, y], [x2 + (x2 > x1 ? -1 : 1), y], { style, label, note });
  });
});