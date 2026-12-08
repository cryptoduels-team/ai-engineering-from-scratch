'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const agent = load(path.join(__dirname, '../../capture/lab/summary/demos-x86.json')).stateful_agent;
const after = kind => agent[kind].turns.find(turn => turn.phase === 'resumed');
const memory = after('memory');
const volumes = after('volumes');
const rows = [
  ['conversation', `${memory.memory_turns} de ${memory.db_turns} messages`, true, `${volumes.memory_turns} de ${volumes.db_turns} messages`, true],
  ['cargados de SQLite al start', `${memory.rehydrated_from_db} messages`, true, `${volumes.rehydrated_from_db} messages`, true],
  ['nota en una variable', memory.note ? 'ok' : 'perdida', Boolean(memory.note), volumes.note ? 'ok' : 'perdida', Boolean(volumes.note)],
  ['archivo bajo /tmp', memory.scratch_file ? 'ok' : 'perdido', memory.scratch_file, volumes.scratch_file ? 'ok' : 'perdido', volumes.scratch_file],
  ['edad del proceso', `${memory.process_age_s} s, mismo proceso`, true, `${volumes.process_age_s} s, proceso nuevo`, false],
  ['tiempo de este turno', `${memory.seconds.toFixed(2)} s`, true, `${volumes.seconds.toFixed(2)} s`, false],
];

module.exports = figure('fig-9-2', {
  height: 318,
  title: 'Qué retiene el agente en el primer turno tras un suspend, bajo cada fidelity',
  desc: `Dos columnas para el mismo agente en su primer turno tras un suspend, en el segundo guest x86 server. Bajo memory fidelity retiene ${memory.memory_turns} messages, su nota, su archivo bajo /tmp, y el mismo proceso con ${memory.process_age_s} segundos de edad, y el turno tomó ${memory.seconds.toFixed(2)} segundos. Bajo volumes fidelity retiene ${volumes.memory_turns} messages porque cargó ${volumes.rehydrated_from_db} desde SQLite, perdió la nota y el archivo, el proceso tiene ${volumes.process_age_s} segundos, y el turno tomó ${volumes.seconds.toFixed(2)} segundos.`,
}, f => {
  const left = 214;
  const right = 430;
  f.box({ x: left, y: 16, w: 196, h: 40, hue: 'green', title: 'memory fidelity', sub: 'SNAPSHOT_FIDELITY_MEMORY' });
  f.box({ x: right, y: 16, w: 196, h: 40, hue: 'teal', title: 'volumes fidelity', sub: 'SNAPSHOT_FIDELITY_VOLUMES' });
  rows.forEach(([name, a, aOk, b, bOk], index) => {
    const y = 72 + index * 40;
    f.rule(16, y - 6, 626, y - 6, { hue: 'ink-mute', opacity: 0.25 });
    f.text(16, y + 16, name, { size: 12, weight: 700 });
    f.dot(left + 10, y + 12, { hue: aOk ? 'green' : 'rose', r: 4 });
    f.text(left + 22, y + 16, a, { size: 11.5, hue: aOk ? 'green' : 'rose' });
    f.dot(right + 10, y + 12, { hue: bOk ? 'green' : 'rose', r: 4 });
    f.text(right + 22, y + 16, b, { size: 11.5, hue: bOk ? 'green' : 'rose' });
  });
});
