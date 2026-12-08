'use strict';

const { figure } = require('../../../_shared/figkit.js');

const lanes = [
  { title: 'actor f-main', sub: 'no manda secreto', hue: 'green' },
  { title: 'atenet-egress', sub: 'una regla http', hue: 'indigo' },
  { title: 'credential', sub: 'provider k8s.io', hue: 'blue' },
  { title: 'Secret', sub: 'cred-ns/api-token', hue: 'grey' },
  { title: 'whoami', sub: 'host upstream', hue: 'olive' },
];
const cx = index => 76 + index * 124;

const rows = [
  [0, 1, 'call', 'Authorization: placeholder', 'GET / por el túnel'],
  [1, 2, 'call', 'FetchSecret', 'referencia, identidad del actor'],
  [2, 3, 'call', 'leer la key token', 'lab-f puede usar cred-ns'],
  [2, 1, 'reply', 'el secret', null],
  [1, 4, 'call', 'Authorization: Bearer <secret>', 'el gateway sobrescribió el valor'],
  [4, 0, 'fail', '200, el body repite los headers', 'el actor lee el secret'],
];

module.exports = figure('fig-6-5', {
  height: 366,
  title: 'Una petición con un header placeholder',
  desc: 'Cinco líneas de vida: el actor f-main, atenet-egress, el provider de credential k8s.io, el Kubernetes Secret cred-ns/api-token, y el host upstream whoami. Seis intercambios numerados: el actor manda una petición con el header Authorization en un placeholder, atenet-egress llama FetchSecret con la referencia y la identidad del actor, el provider lee la key token del Secret, y este devuelve el secret. atenet-egress manda la petición al upstream con Authorization en Bearer y el secret. El upstream responde 200 con un body que repite los headers de la petición, así que el actor lee el secret.',
}, f => {
  lanes.forEach((lane, index) => {
    f.box({ x: cx(index), y: 8, w: 118, h: 40, hue: lane.hue, title: lane.title, sub: lane.sub, titleSize: 11, anchor: 'middle', pad: 3 });
    f.lifeline(cx(index), 48, 356);
  });
  rows.forEach(([from, to, style, label, note], index) => {
    const y = 84 + index * 46;
    f.beat(index + 1);
    f.step(12, y, index + 1);
    const x1 = cx(from);
    const x2 = cx(to);
    f.arrow([x1, y], [x2 + (x2 > x1 ? -1 : 1), y], { style, label, note: note || undefined });
  });
});
