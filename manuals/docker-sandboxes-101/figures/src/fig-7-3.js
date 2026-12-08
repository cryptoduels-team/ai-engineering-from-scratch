'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

const ORIGIN = Date.UTC(2025, 8, 1);
const MONTH = 40;
const xOf = iso => {
  const [y, m, d] = iso.split('-').map(Number);
  return Math.round(60 + ((Date.UTC(y, m - 1, d) - ORIGIN) / (30.44 * 86400000)) * MONTH);
};

const events = [
  { n: 1, date: '2025-09-18', track: 'agent', row: 'old', text: '2025-09-18: blog de lanzamiento de cagent, el repo público data de 2025-09-01' },
  { n: 2, date: '2025-10-23', track: 'agent', row: 'old', text: '2025-10-23: Desktop 4.49.0 integra el agente, renombrado luego en las notas' },
  { n: 3, date: '2025-11-06', track: 'sandbox', row: 'old', text: '2025-11-06: Desktop 4.50.0, docker sandbox run basado en container (timeline del plan)' },
  { n: 4, date: '2026-01-26', track: 'sandbox', row: 'old', removal: true, text: '2026-01-26: Desktop 4.58.0, sandboxes microVM, --mount-docker-socket eliminado' },
  { n: 5, date: '2026-02-16', track: 'agent', row: 'new', text: '2026-02-16 y 02-19: plugin docker agent v1.23.3, v1.23.4 reestructura' },
  { n: 6, date: '2026-02-18', track: 'sandbox', row: 'old', text: '2026-02-18: Desktop 4.61.0 integra el plugin v0.12.0, el help legacy citado aquí' },
  { n: 7, date: '2026-03-09', track: 'agent', row: 'new', text: '2026-03-09: v1.30.0 completa el rename a docker-agent, CAGENT_* aún se leen' },
  { n: 8, date: '2026-03-31', track: 'sandbox', row: 'new', text: '2026-03-31: v0.21.0, el primer tag público standalone de sbx' },
  { n: 9, date: '2026-06-29', track: 'sandbox', row: 'old', removal: true, text: '2026-06-29: Desktop 4.80.0 elimina el plugin docker sandbox' },
  { n: 10, date: '2026-07-06', track: 'agent', row: 'old', removal: true, text: '2026-07-06: Desktop 4.81.0 elimina el binario cagent' },
  { n: 11, date: '2026-09-21', track: 'sandbox', row: 'new', text: '2026-09-21: v0.45.0 añade sbx --cloud y kits v3' },
  { n: 12, date: '2026-10-07', track: 'sandbox', row: 'new', text: '2026-10-05 y 10-07: v0.47.0 y v1.149.0, el pin de este manual' },
];

const tracks = {
  sandbox: { label: 'sandboxes', old: 62, new: 96, oldSpan: ['2025-11-06', '2026-06-29'], newSpan: ['2026-03-31', '2026-10-07'], hue: 'blue', oldName: 'docker sandbox plugin', newName: 'sbx' },
  agent: { label: 'agente', old: 160, new: 194, oldSpan: ['2025-09-18', '2026-07-06'], newSpan: ['2026-02-16', '2026-10-07'], hue: 'violet', oldName: 'cagent', newName: 'docker-agent' },
};

module.exports = figure('fig-7-3', {
  height: 516,
  title: 'Dos tracks de producto de 2025-09 a 2026-10',
  desc: 'Dos tracks sobre un eje de fechas de 2025-09 a 2026-10. El track sandboxes muestra el plugin docker sandbox como barra gris desde 2025-11-06 hasta su eliminación en Desktop 4.80.0 el 2026-06-29, y sbx como barra azul desde v0.21.0 el 2026-03-31 hasta v0.47.0 el 2026-10-05. El track agente muestra cagent como barra gris desde el blog de lanzamiento del 2025-09-18 hasta su eliminación en Desktop 4.81.0 el 2026-07-06, y docker-agent como barra violeta desde el plugin v1.23.3 el 2026-02-16 hasta v1.149.0 el 2026-10-07. Líneas rosa marcan tres eliminaciones: el mount del socket con Desktop 4.58.0, el plugin con 4.80.0 y el binario cagent con 4.81.0. Una clave numerada lista los doce eventos.',
}, f => {
  for (const track of Object.values(tracks)) {
    f.kicker(20, track.old - 18, track.label);
    f.rect(xOf(track.oldSpan[0]), track.old, xOf(track.oldSpan[1]) - xOf(track.oldSpan[0]), 16, { fill: color('grey-fill'), stroke: color('grey-ink') });
    f.rect(xOf(track.newSpan[0]), track.new, xOf(track.newSpan[1]) - xOf(track.newSpan[0]), 16, { fill: color(`${track.hue}-fill`), stroke: color(`${track.hue}-ink`) });
    f.text(xOf(track.oldSpan[0]) + 12, track.old - 7, track.oldName, { size: 11, hue: 'grey' });
    f.text(xOf(track.newSpan[0]) + 12, track.new - 7, track.newName, { size: 11, hue: track.hue });
  }
  for (const event of events.filter(item => item.removal)) {
    const track = tracks[event.track];
    const x = xOf(event.date);
    const cy = (event.row === 'old' ? track.old : track.new) + 8;
    if (track !== tracks.sandbox || event.row !== 'old') f.rule(x, 30, x, cy - 12, { hue: 'rose', dash: 'dashed', width: 1.4 });
    f.rule(x, cy + 12, x, 226, { hue: 'rose', dash: 'dashed', width: 1.4 });
  }
  f.rule(60, 236, 620, 236, { hue: 'ink' });
  for (const [label, date] of [['2025-09', '2025-09-01'], ['2025-12', '2025-12-01'], ['2026-03', '2026-03-01'], ['2026-06', '2026-06-01'], ['2026-09', '2026-09-01']]) {
    const x = xOf(date);
    f.rule(x, 232, x, 240, { hue: 'ink' });
    f.text(x, 254, label, { size: 11, anchor: 'middle', hue: 'ink-soft' });
  }
  for (const event of events) {
    const track = tracks[event.track];
    const y = event.row === 'old' ? track.old + 8 : track.new + 8;
    f.step(xOf(event.date), y, event.n, { hue: event.removal ? 'rose' : track.hue });
  }
  f.kicker(20, 282, 'clave');
  events.forEach((event, index) => {
    const y = 302 + index * 18;
    f.step(30, y - 4, event.n, { hue: event.removal ? 'rose' : tracks[event.track].hue });
    f.text(48, y, event.text, { size: 11, serif: true });
  });
});
