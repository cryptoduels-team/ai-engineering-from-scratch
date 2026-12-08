'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const data = load(path.join(__dirname, '../../capture/lab/summary/validation-fidelity-x86.json'));
const level = name => data.levels.find(l => l.fidelity === `SNAPSHOT_FIDELITY_${name}`);
const two = value => (Math.round(value * 100) / 100).toFixed(2);
const size = snapshot => (snapshot.kib < 1024 ? `${snapshot.kib} KiB` : `${snapshot.mib.toFixed(1)} MiB`);
const column = (name, x, keeps, resume) => {
  const l = level(name);
  const c = l.after_last_resume;
const median = `${two(l.resume_node.seconds.median)} s mediana de ${l.resume_node.seconds.n}`;
  return { name, x, keeps, resume, median, snapshot: `snapshot ${size(l.node_snapshot)}`, seen: [`memory ${c.memory_count}, rootfs ${c.rootfs_count},`, `volume ${c.volume_count}`], level: l };
};
const columns = [
  column('VOLUMES', 150, [true, false, false], 'procesos nuevos'),
  column('ROOTFS', 310, [true, true, false], 'procesos nuevos'),
  column('MEMORY', 470, [true, true, true], 'los mismos procesos'),
];
const calls = columns[0].level.requests;
const said = columns.map(c => `${c.name}: counts ${c.seen.join(' ')}, ${c.median}, ${c.snapshot}`).join('. ');
const layers = [
  ['volúmenes durables', 'montajes durableDir'],
  ['filesystem root', 'escrituras desde el boot'],
  ['memoria de procesos', 'procesos y RAM'],
];

module.exports = figure('fig-3-4b', {
  height: 370,
  title: 'Qué conserva cada nivel de fidelity del snapshot',
  desc: `Tres columnas para los tres niveles de snapshot fidelity. SNAPSHOT_FIDELITY_VOLUMES conserva solo los volúmenes durables y reanuda con procesos nuevos. SNAPSHOT_FIDELITY_ROOTFS conserva los volúmenes durables y las escrituras del filesystem root, y también reanuda con procesos nuevos. SNAPSHOT_FIDELITY_MEMORY conserva volúmenes, escrituras del filesystem root y memoria de procesos, así que continúan los mismos procesos. Las filas bajo las columnas dan lo que mostró un actor por cada nivel en el guest servidor x86 tras ${calls} llamadas con suspends entre ellas: sus tres conteos, su resume mediano desde el node, y el tamaño de su snapshot. ${said}.`,
}, f => {
  f.kicker(20, 18, 'Capa');
  columns.forEach(column => {
    f.text(column.x + 75, 18, column.name, { size: 12, weight: 700, anchor: 'middle' });
  });
  layers.forEach(([title, sub], row) => {
    const y = 30 + row * 58;
    f.text(20, y + 22, title, { size: 12, weight: 700 });
    f.text(20, y + 38, sub, { size: 11, serif: true, hue: 'ink-soft' });
    columns.forEach(column => {
      const kept = column.keeps[row];
      f.box({ x: column.x, y, w: 150, h: 48, hue: kept ? 'teal' : 'grey', dash: kept ? undefined : 'dashed', title: kept ? 'guardado' : 'fuera', weight: kept ? 700 : 400 });
    });
  });
  f.kicker(20, 222, 'Al reanudar');
  f.kicker(20, 280, 'Conteos');
  f.text(20, 296, `tras ${calls} llamadas`, { size: 11, serif: true, hue: 'ink-soft' });
  columns.forEach(c => {
    f.text(c.x + 75, 222, c.resume, { size: 11.5, weight: 700, anchor: 'middle', hue: 'ink' });
    f.text(c.x + 75, 238, c.median, { size: 11, serif: true, anchor: 'middle', hue: 'violet' });
    f.text(c.x + 75, 254, c.snapshot, { size: 11, serif: true, anchor: 'middle', hue: 'teal' });
    c.seen.forEach((line, index) => f.text(c.x + 75, 280 + index * 16, line, { size: 11, serif: true, anchor: 'middle', hue: 'ink-soft' }));
  });
  f.rule(20, 264, 620, 264, { hue: 'ink-mute', opacity: 0.4 });
  f.text(20, 326, 'Los nombres del enum llevan el prefijo SNAPSHOT_FIDELITY_.', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 342, 'Cada nivel incluye los niveles a su izquierda.', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 358, 'Un conteo de 1 significa que el conteo empezó de nuevo en el último resume.', { size: 11, serif: true, hue: 'ink-soft' });
});
