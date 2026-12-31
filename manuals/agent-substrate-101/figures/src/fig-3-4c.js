'use strict';

const path = require('path');
const { figure, color } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const data = load(path.join(__dirname, '../../capture/lab/summary/footprint-x86.json'));
const full = data.with_25_suspended_actors;
const empty = data.after_delete;
const held = data.local_snapshot_per_actor.reduce((sum, row) => sum + row.x, 0) * (full.actors / data.local_snapshot_per_actor.length);
const mib = value => value.toLocaleString('en-US');
const rows = [
  { name: 'snapshots en el node', key: 'node_snapshots_mib', hue: 'violet', note: 'desaparecen con los actores' },
  { name: 'snapshot cache en el node', key: 'node_snapshot_cache_mib', hue: 'violet', note: 'no se encogió' },
  { name: 'object store', key: 'object_store_mib', hue: 'teal', note: 'los golden snapshots quedan' },
];
const X0 = 204;
const X1 = 572;
const MAX = 12000;
const px = value => X0 + (value / MAX) * (X1 - X0);

module.exports = figure('fig-3-4c', {
  height: 306,
  title: 'Uso de disk de 25 actores suspendidos, y qué devuelve un delete',
  desc: `Barras horizontales con los MiB que reporta du en tres lugares en el guest servidor x86, con ${full.actors} actores suspendidos que retienen ${mib(held)} MiB de memoria en conjunto y de nuevo tras haber borrado los actores. Snapshots en el node: ${mib(full.node_snapshots_mib)} MiB, luego ${mib(empty.node_snapshots_mib)} MiB. Snapshot cache en el node: ${mib(full.node_snapshot_cache_mib)} MiB, luego ${mib(empty.node_snapshot_cache_mib)} MiB. Object store: ${mib(full.object_store_mib)} MiB, luego ${mib(empty.object_store_mib)} MiB, que son los golden snapshots de los cinco templates. Una línea discontinua marca ${mib(held)} MiB.`,
}, f => {
  f.rect(20, 10, 14, 10, { fill: color('ink-soft'), stroke: 'none' });
  f.text(40, 19, `con ${full.actors} actores suspendidos`, { size: 11, hue: 'ink-soft' });
  f.rect(250, 10, 14, 10, { fill: color('paper'), stroke: color('ink-soft') });
  f.text(270, 19, 'tras haber borrado los actores', { size: 11, hue: 'ink-soft' });

  f.rule(px(held), 34, px(held), 216, { hue: 'ink', dash: 'dashed' });
  f.text(px(held) - 6, 256, `${mib(held)} MiB: la memoria que retienen los ${full.actors} actores`, { size: 11, serif: true, hue: 'ink-soft', anchor: 'end' });

  rows.forEach((row, index) => {
    const y = 60 + index * 52;
    const before = full[row.key];
    const after = empty[row.key];
    f.text(X0 - 10, y + 12, row.name, { size: 11.5, anchor: 'end', weight: 700 });
    f.text(X0 - 10, y + 28, row.note, { size: 11, serif: true, hue: 'ink-soft', anchor: 'end' });
    f.rect(X0, y, px(before) - X0, 15, { fill: color(`${row.hue}-ink`), stroke: 'none' });
    f.text(px(before) + 6, y + 12, mib(before), { size: 11.5, hue: row.hue, weight: 700, knock: px(before) < px(held) });
    f.rect(X0, y + 18, Math.max(px(after) - X0, 1), 15, { fill: color(`${row.hue}-fill`), stroke: color(`${row.hue}-ink`) });
    f.text(px(after) + 6, y + 30, mib(after), { size: 11.5, hue: row.hue });
  });

  f.rule(X0, 34, X0, 216, { hue: 'ink' });
  f.rule(X0, 216, X1, 216, { hue: 'ink' });
  for (let tick = 0; tick <= MAX; tick += 2000) {
    f.rule(px(tick), 216, px(tick), 220, { hue: 'ink' });
    f.text(px(tick), 233, mib(tick), { size: 11, anchor: 'middle', hue: 'ink-soft' });
  }
  f.text(X1 + 12, 256, 'MiB', { size: 11.5, serif: true, hue: 'ink-soft' });
  f.text(20, 281, 'Cinco actores por cada 0/50/200/500/1000 MiB de bytes aleatorios, de 3 a 8 min de edad.', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 296, 'El object store guarda un snapshot por actor y un golden por template.', { size: 11, serif: true, hue: 'ink-soft' });
});
