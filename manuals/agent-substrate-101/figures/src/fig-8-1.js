'use strict';

const { figure } = require('../../../_shared/figkit.js');
const forms = require('../../../_shared/forms.js');

const tables = ['atespaces', 'actors', 'actor_templates', 'tags', 'actor_egress_policies', 'workers', 'worker_assignments', 'leases'];
const address = ['gs://ate-snapshots/', 'atespaces/<atespace>/', 'actors/<actor uid>/', 'snapshots/<uuid>'];

module.exports = figure('fig-8-1', {
  height: 614,
  title: 'Los tres lugares que retienen un actor',
  desc: 'Un dibujo isométrico de tres almacenes. Dos réplicas de ate-api-server leen y escriben registros de actor en un Postgres de una réplica, dibujado como un cilindro con una banda para la fila del actor. En el node, atelet escribe cada punto de control en el disco del node, dibujado como una bandeja que retiene los node-local snapshots y la caché de snapshots, y lo sube cinco minutos después al object store, dibujado como un bucket. Con 25 actores suspendidos el node retuvo 8,801 MiB de snapshots y 1,765 MiB de cache, y el bucket retuvo 10,824 MiB. Tras borrar los actores el bucket retuvo 2,064 MiB.',
}, f => {
  const U = forms.isoView(f, { ox: 150, oy: 92, angle: 'true' });
  const D = forms.isoView(f, { ox: 176, oy: 388, angle: 'true' });
  const tag = (x, y, title, sub, hue, anchor = 'start') => {
    f.text(x, y, title, { size: 12, weight: 700, hue, anchor });
    if (sub) f.text(x, y + 15, sub, { size: 11, serif: true, hue: 'ink-soft', anchor });
  };

  forms.tower(f, U, [0, -52, 0], 'blue', { mark: { id: 'substrate', size: 38, inset: 3, rise: 38 } });
  forms.tower(f, U, [0, 8, 0], 'blue', { mark: { id: 'substrate', size: 38, inset: 3, rise: 38 } });
  const postgres = forms.cylinder(f, U, [196, 0, 0], 'teal', { r: 24, h: 66, mark: { id: 'postgresql', size: 32, drop: 3 } });
  tag(20, 158, 'ate-api-server', '2 réplicas', 'blue');

  tag(410, 24, 'Postgres', 'postgres-0, 1 réplica', 'teal');
  f.kicker(410, 62, 'tablas', { hue: 'teal' });
  tables.forEach((name, index) => f.text(410, 79 + index * 16, name, { size: 11, hue: name === 'actors' ? 'teal' : undefined, weight: name === 'actors' ? 700 : undefined }));
  f.leader([404, 91], postgres.rim(9.5), { hue: 'teal' });
  f.text(410, 213, 'ningún actor está en etcd', { size: 11, serif: true, hue: 'ink-soft' });

  forms.slab(f, D, [-34, -52, 0], 'grey', { w: 324, d: 124, mark: { id: 'kubernetes', size: 40, at: [258, 44] } });
  const atelet = forms.unit(f, D, [0, -18, 0], 'violet');
  const tray = forms.shell(f, D, [130, -34, 0], 'violet', { w: 132, d: 68, h: 9, lip: 9 });
  forms.sheets(f, D, [140, -20, 3], 'teal', { size: 40, count: 5, gap: 3.5 });
  forms.sheets(f, D, [202, -20, 3], 'teal', { size: 40, count: 2, gap: 3.5 });
  tray.front();
  const bucket = forms.bucket(f, D, [18, -214, 0], 'teal');

  tag(atelet.left[0] - 6, atelet.left[1] - 44, 'atelet', 'uno en cada node', 'violet', 'end');
  tag(452, 262, 'object store', 'rustfs en kind, 1 pod', 'teal');
  f.kicker(452, 300, 'dirección del snapshot', { hue: 'teal' });
  address.forEach((part, index) => f.text(452 + index * 8, 317 + index * 16, part, { size: 11 }));
  f.kicker(452, 392, 'medido', { hue: 'teal' });
  f.text(452, 409, '10,824 MiB, 25 actores', { size: 11 });
  f.text(452, 425, '2,064 MiB tras borrar', { size: 11 });
  f.text(452, 444, 'los golden snapshots quedan', { size: 11, serif: true, hue: 'ink-soft' });

  tag(20, 506, 'disk del node', '/var/lib/ate', 'violet');
  f.kicker(20, 544, 'directorios', { hue: 'violet' });
  f.kicker(176, 544, 'medido', { hue: 'violet' });
  f.text(20, 561, 'snapshots/<actor uid>', { size: 11 });
  f.text(176, 561, '8,801 MiB', { size: 11 });
  f.leader([240, 557], D.P(140, 20, 3), { hue: 'teal' });
  f.text(20, 577, 'snapshot-cache/', { size: 11 });
  f.text(176, 577, '1,765 MiB', { size: 11 });
  f.leader([240, 573], D.P(202, 20, 3), { hue: 'teal' });
  f.text(20, 596, 'la copia dura 30 minutos', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(430, 574, 'el node', { size: 11, serif: true, hue: 'ink-mute' });

  f.beat(1);
  f.isoFlow(U, [[58, 0, 0], [166, 0, 0]], { style: 'write' });
  f.text(...U.P(112, 0, 15), 'cada llamada', { size: 11.5, hue: 'teal', anchor: 'middle', knock: true });
  f.beat(2);
  f.isoFlow(D, [[40, 0, 0], [126, 0, 0]], { style: 'write' });
  f.text(...D.P(83, 0, 15), 'punto de control', { size: 11.5, hue: 'teal', anchor: 'middle', knock: true });
  f.beat(3);
  f.isoFlow(D, [[18, -22, 0], [18, -186, 0]], { style: 'write' });
  f.text(...D.P(18, -104, 15), 'subida, 5 min después', { size: 11.5, hue: 'teal', anchor: 'middle', knock: true });
});
