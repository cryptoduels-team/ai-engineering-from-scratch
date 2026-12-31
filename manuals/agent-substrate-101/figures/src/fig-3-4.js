'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const data = load(path.join(__dirname, '../../capture/lab/summary/timers-x86.json'));
const X0 = 96;
const X1 = 612;
const MINUTES = 43;
const px = minutes => X0 + (minutes / MINUTES) * (X1 - X0);
const clock = seconds => `${Math.floor(seconds / 60)} min ${Math.round(seconds % 60)} s`;
const upload = Math.min(...data.actors.map(a => a.seconds_to_upload));
const detach = Math.max(...data.actors.map(a => a.seconds_to_detach));
const resumes = load(path.join(__dirname, '../../capture/lab/summary/resume-x86.json')).object_store_default_timers.points;
const resumeOf = mib => resumes.find(p => p.x === mib).seconds.median;
const origin = Math.min(...data.actors.map(a => Date.parse(a.suspended_at)));
const disk = data.node_local_snapshots.map(row => ({ minutes: (Date.parse(row.t) - origin) / 60000, mib: row.mib }));
const diskHigh = Math.max(...disk.map(row => row.mib));
const diskLow = Math.min(...disk.map(row => row.mib));

module.exports = figure('fig-3-4', {
  height: 352,
  title: 'Dónde vive un snapshot tras un suspend asíncrono',
  desc: `Una línea de tiempo de cuatro actores, d0, d50, d200 y d500, a lo largo de 43 minutos tras un suspend asíncrono con los temporizadores por defecto de atelet en el guest servidor x86. Durante los primeros 5 minutos cada snapshot está solo en el node y su estado es PENDING. Desde unos 5 minutos hasta unos 30 minutos el snapshot está en el node y en el object store. Tras unos 30 minutos la copia del node se elimina y solo queda la copia del object store. Las tres primeras subidas se completaron tras 5 min 1 s a 5 min 2 s, y el de 500 MiB tras 5 min 11 s. Una petición 42 minutos tras el suspend reanudó cada actor desde el object store en ${data.actors.map(a => `${resumeOf(a.mib).toFixed(2)} s`).join(', ')}. Una fila de puntos bajo las barras muestra el tamaño de los snapshots en el disco del node en cada una de ${disk.length} muestras: ${diskHigh} MiB hasta que se eliminaron las copias del node y ${diskLow} MiB después.`,
}, f => {
  f.rect(20, 14, 14, 10, { hue: 'rose', dash: 'dashed' });
  f.text(40, 23, 'solo node, PENDING', { size: 11, hue: 'rose' });
  f.rect(196, 14, 14, 10, { hue: 'violet' });
  f.text(216, 23, 'node y object store', { size: 11, hue: 'violet' });
  f.rect(390, 14, 14, 10, { hue: 'teal' });
  f.text(410, 23, 'solo object store', { size: 11, hue: 'teal' });

  data.actors.forEach((actor, index) => {
    const y = 66 + index * 38;
    const up = actor.seconds_to_upload / 60;
    const down = actor.seconds_to_detach / 60;
    f.text(20, y + 14, actor.actor, { size: 12, weight: 700 });
    f.text(56, y + 14, `${actor.mib}`, { size: 11, serif: true, hue: 'ink-soft' });
    f.rect(px(0), y, px(up) - px(0), 20, { hue: 'rose', dash: 'dashed' });
    f.rect(px(up), y, px(down) - px(up), 20, { hue: 'violet' });
    f.rect(px(down), y, px(42) - px(down), 20, { hue: 'teal' });
    f.dot(px(42), y + 10, { hue: 'amber', r: 3.5 });
    f.text(px(42) - 8, y + 14, `reanudado en ${resumeOf(actor.mib).toFixed(2)} s`, { size: 11, serif: true, hue: 'ink-soft', anchor: 'end' });
  });
  f.text(56, 56, 'MiB', { size: 11, serif: true, hue: 'ink-soft' });

  f.rule(px(upload / 60), 30, px(upload / 60), 266, { hue: 'teal', dash: 'dashed', width: 1.2 });
  f.text(px(upload / 60) + 6, 40, `subida hecha tras ${clock(upload)}`, { size: 11, hue: 'teal' });
  f.rule(px(detach / 60), 46, px(detach / 60), 266, { hue: 'violet', dash: 'dashed', width: 1.2 });
  f.text(px(detach / 60) - 6, 56, `copia del node eliminada tras ${clock(detach)}`, { size: 11, hue: 'violet', anchor: 'end' });

  f.text(20, 232, 'node', { size: 12, weight: 700 });
  f.text(20, 247, 'disk', { size: 12, weight: 700 });
  for (const row of disk) f.dot(px(row.minutes), row.mib === diskHigh ? 226 : 252, { hue: 'violet', r: 2 });
  f.text(px(6), 244, `${diskHigh} MiB de snapshots, un punto por cada muestra`, { size: 11, serif: true, hue: 'violet' });
  f.text(px(30.6), 242, `${diskLow} MiB`, { size: 11, serif: true, hue: 'violet' });

  f.rule(X0, 272, X1, 272, { hue: 'ink' });
  for (let m = 0; m <= 40; m += 5) {
    f.rule(px(m), 268, px(m), 276, { hue: 'ink' });
    f.text(px(m), 290, String(m), { size: 11, anchor: 'middle', hue: 'ink-soft' });
  }
  f.kicker(20, 290, 'Minutos');
  f.dot(26, 312, { hue: 'amber', r: 3.5 });
  f.text(36, 316, 'una petición 42 min tras el suspend: cada actor se reanudó desde el object store', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 336, 'En la parte rosa, perder la copia del node deja el actor CRASHED. Cada vez llega como máximo 10 s tarde.', { size: 11, serif: true, hue: 'ink-soft' });
});
