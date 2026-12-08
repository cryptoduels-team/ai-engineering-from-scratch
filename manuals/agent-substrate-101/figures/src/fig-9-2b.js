'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const agent = load(path.join(__dirname, '../../capture/lab/summary/demos-x86.json')).stateful_agent;
const groups = [
  { label: 'actor en running', kind: 'memory', phase: 'warm', hue: 'green' },
  { label: 'actor en running', kind: 'volumes', phase: 'warm', hue: 'teal' },
  { label: 'tras un suspend', kind: 'memory', phase: 'resumed', hue: 'green' },
  { label: 'tras un suspend', kind: 'volumes', phase: 'resumed', hue: 'teal' },
].map(group => ({ ...group, values: agent[group.kind].turns.filter(turn => turn.phase === group.phase).map(turn => turn.seconds) }));
const TOP = 36;
const BOTTOM = 256;
const MAX = 6;
const py = seconds => BOTTOM - (seconds / MAX) * (BOTTOM - TOP);
const xs = [140, 270, 420, 540];
const two = value => value.toFixed(2);
const range = values => `${two(Math.min(...values))} to ${two(Math.max(...values))} s`;

module.exports = figure('fig-9-2b', {
  height: 318,
  title: 'El tiempo de un turno del agente, por fidelity y por el estado del actor',
  desc: `Segundos de un turno del agente en el client, en el segundo guest x86 server con un mock model. En un actor en running un turno tomó ${range(groups[0].values)} bajo memory fidelity y ${range(groups[1].values)} bajo volumes fidelity, con ${groups[0].values.length} turnos cada uno. Tras un suspend un turno tomó ${range(groups[2].values)} bajo memory fidelity y ${range(groups[3].values)} bajo volumes fidelity, con ${groups[2].values.length} turnos cada uno.`,
}, f => {
  for (let s = 0; s <= MAX; s += 1) {
    f.rule(70, py(s), 600, py(s), { hue: 'ink-mute', opacity: s === 0 ? 1 : 0.2 });
    f.text(60, py(s) + 4, String(s), { size: 11, anchor: 'end', hue: 'ink-soft' });
  }
  f.text(70, 22, 'segundos de un turno, en el client', { size: 11.5, serif: true, hue: 'ink-soft' });
  groups.forEach((group, index) => {
    const x = xs[index];
    group.values.forEach((value, n) => f.dot(x + (n - (group.values.length - 1) / 2) * 9, py(value), { hue: group.hue, r: 3.4 }));
    const top = py(Math.max(...group.values));
    f.text(x, top - 24, `fidelity ${group.kind}`, { size: 11.5, weight: 700, hue: group.hue, anchor: 'middle', knock: true });
    f.text(x, top - 10, range(group.values), { size: 11, serif: true, hue: 'ink-soft', anchor: 'middle', knock: true });
  });
  f.text(205, BOTTOM + 20, 'un turno en un actor en running', { size: 12, weight: 700, anchor: 'middle' });
  f.text(480, BOTTOM + 20, 'un turno que reanuda el actor', { size: 12, weight: 700, anchor: 'middle' });
  f.text(205, BOTTOM + 36, `${groups[0].values.length} turnos por fidelity`, { size: 11, serif: true, hue: 'ink-soft', anchor: 'middle' });
  f.text(480, BOTTOM + 36, `${groups[2].values.length} turnos por fidelity`, { size: 11, serif: true, hue: 'ink-soft', anchor: 'middle' });
});
