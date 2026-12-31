'use strict';

const fs = require('fs');
const path = require('path');
const { figure } = require('../../../_shared/figkit.js');

const text = fs.readFileSync(path.join(__dirname, '../../capture/lab/internals/04-interrupt/trace.txt'), 'utf8');
const part = (start, end) => {
  const i = text.indexOf(start);
  const j = end ? text.indexOf(end, i + 1) : -1;
  if (i < 0) throw new Error(`fig-2-4: no "${start}"`);
  return text.slice(i, j < 0 ? undefined : j);
};
const logs = body => [...body.matchAll(/^\s+(\{"node".*\})$/gm)].map(m => JSON.parse(m[1]));
const ids = body => [...body.matchAll(/returned interrupt id=([0-9a-f]+) value=\{'q': '([^']+)'\}/g)].map(m => ({ id: m[1].slice(0, 8), q: m[2] }));

const run1 = part('## run 1', '## run 2a');
const run2a = part('## run 2a', '## run 2b');
const run2b = part('## run 2b', '## run 3');
const run3 = part('## run 3', '## model calls per invocation');
const perCall = JSON.parse(/## model calls per invocation: (\{.*\})/.exec(text)[1].replace(/'/g, '"'));
const history = [...part('## checkpoint history').matchAll(/step=(-?\d+) source=(\w+)/g)].map(m => Number(m[1]));
if (history.length !== 4) throw new Error('fig-2-4: expected four checkpoints');
const err = /raises (\w+):/.exec(run2a)[1];
const reapplied = /reapplied\(no rerun\)=\['(\w+)'\]/.exec(run2b)[1];
const i1 = ids(run1);
const i2 = ids(run2b);
const enter = (body, node) => logs(body).find(l => l.node === node && l.event.startsWith('enter'));
const listOf = (body, node) => `[${(enter(body, node)['scratchpad.resume'] || []).join(', ')}]`;
const ran = (body, node) => logs(body).some(l => l.node === node);
const calls = (body, node) => logs(body).filter(l => l.node === node && l.event.startsWith('model call')).length;
const returned = (body, node) => logs(body).filter(l => l.node === node && /returned/.test(l.event)).map(l => /'([^']+)'/.exec(l.event)[1]);
const plural = n => `${n} ${n === 1 ? 'llamada' : 'llamadas'} a modelo`;

const askId1 = i1[0].id;
const approveId = i1[1].id;
const askId2 = i2[0].id;
const nullResume = enter(run3, 'ask').null_resume;
const total = Object.values(perCall).reduce((a, b) => a + b, 0);

const cells = {
  ask: [
    { hue: 'amber', lines: [`enter, list ${listOf(run1, 'ask')}`, plural(calls(run1, 'ask')), 'call #0 se detiene', `id ${askId1}`] },
    { hue: 'amber', lines: [`enter, list ${listOf(run2b, 'ask')}`, plural(calls(run2b, 'ask')), `#0 devuelve ${returned(run2b, 'ask')[0]}`, `#1 para en ${askId2}`] },
    { hue: 'teal', lines: [`enter, list ${listOf(run3, 'ask')}`, plural(calls(run3, 'ask')), `#0 replay de ${returned(run3, 'ask')[0]}`, `#1: ${nullResume}, listo`] },
  ],
  approve: [
    { hue: 'amber', lines: [`enter, list ${listOf(run1, 'approve')}`, plural(calls(run1, 'approve')), 'call #0 se detiene', `id ${approveId}`] },
    { hue: 'teal', lines: [`enter, list ${listOf(run2b, 'approve')}`, plural(calls(run2b, 'approve')), `#0 devuelve ${returned(run2b, 'approve')[0]}`, 'listo'] },
    null,
  ],
  other: [
    { hue: 'teal', lines: ['corre una vez', plural(calls(run1, 'other')), 'listo', 'writes guardadas'] },
    { hue: 'teal', dash: true, lines: ['sin correr', plural(calls(run2b, 'other')), 'writes guardadas', 'reaplicadas'] },
    null,
  ],
  after: [null, null, { hue: 'teal', lines: ['corre', plural(calls(run3, 'after')), 'listo'] }],
};
if (reapplied !== 'other' || ran(run2b, 'other') || ran(run3, 'approve') || !ran(run3, 'after')) throw new Error('fig-2-4: capture does not match the drawing');

const COLS = [
  { x: 108, w: 146, head: 'invoke(input)', sub: 'run 1', key: 'run 1' },
  { x: 260, w: 68, head: "'yes'", sub: 'run 2a', key: 'run 2a' },
  { x: 334, w: 146, head: '{id: answer}', sub: 'run 2b', key: 'run 2b' },
  { x: 486, w: 136, head: "'A2'", sub: 'run 3', key: 'run 3' },
];
const RUN_COL = [0, 2, 3];
const ROWS = ['ask', 'approve', 'other', 'after'];
const Y0 = 62;
const RH = 76;

module.exports = figure('fig-2-4', {
  height: 520,
  title: 'Tres llamadas que responden tres preguntas en dos nodos en paralelo',
  desc: `Una cuadrícula de cuatro nodos contra cuatro llamadas en un thread con InMemorySaver y Qwen3 4B en el guest servidor x86. ask, approve y other corren en paralelo después de START, y after corre al final. ask y approve le piden al modelo una pregunta antes de llamar interrupt. La llamada 1 inicia la ejecución: ask se detiene en su primer interrupt con id ${askId1}, approve se detiene con id ${approveId}, y other termina. La llamada 2a reanuda con un valor plano y lanza ${err}, porque hay dos interrupts en espera, y no hace ninguna llamada al modelo. La llamada 2b reanuda con un mapa de id a respuesta: approve le vuelve a preguntar al modelo, recibe OK, y termina. ask le vuelve a preguntar al modelo, reproduce su primera respuesta, pide su segunda pregunta, y se detiene con id ${askId2}. other no corre, porque sus escrituras guardadas se reaplican. La llamada 3 reanuda con A2: ask corre una tercera vez con dos llamadas al modelo y termina, y after corre. Las llamadas hicieron ${perCall['run 1']}, ${perCall['run 2a']}, ${perCall['run 2b']} y ${perCall['run 3']} llamadas al modelo, ${total} para cinco prompts. El thread guarda ${history.length} checkpoints, steps ${history.slice().reverse().join(', ')}.`,
}, f => {
  f.kicker(20, 22, 'llamada');
  f.text(20, 40, 'valor de resume', { size: 11, serif: true, hue: 'ink-soft' });
  COLS.forEach((c, k) => {
    f.text(c.x + c.w / 2, 22, c.sub, { size: 11, anchor: 'middle', hue: 'ink-mute' });
    f.text(c.x + c.w / 2, 40, c.head, { size: 11.5, anchor: 'middle', weight: 700, hue: k === 1 ? 'rose' : 'violet' });
  });
  ROWS.forEach((node, r) => {
    const y = Y0 + r * RH;
    f.text(20, y + 34, node, { size: 12, weight: 700, hue: 'indigo' });
    f.rule(16, y - 4, 624, y - 4, { hue: 'ink-mute', opacity: 0.3 });
  });
  RUN_COL.forEach((col, k) => {
    f.beat(col === 0 ? 1 : col === 2 ? 3 : 4);
    const c = COLS[col];
    ROWS.forEach((node, r) => {
      const cell = cells[node][k];
      const y = Y0 + r * RH;
      if (!cell) {
        f.text(c.x + c.w / 2, y + 36, '-', { size: 11, anchor: 'middle', hue: 'ink-mute' });
        return;
      }
      f.rect(c.x, y, c.w, RH - 10, { hue: cell.hue, dash: cell.dash ? 'dashed' : undefined });
      cell.lines.forEach((line, i) => f.text(c.x + 6, y + 15 + i * 15, line, { size: 11, hue: i === 0 ? 'ink-soft' : i === 1 ? 'plum' : cell.hue, max: c.w - 10 }));
    });
  });
  f.beat(2);
  const c2 = COLS[1];
  f.rect(c2.x, Y0, c2.w, 3 * RH - 10, { hue: 'rose', dash: 'dashed' });
  ['Runtime', 'Error', '', '2', 'esperando', 'no corre', 'ningún', 'nodo'].forEach((line, i) => {
    if (line) f.text(c2.x + c2.w / 2, Y0 + 40 + i * 16, line, { size: 11, anchor: 'middle', hue: i < 2 ? 'rose' : 'ink-soft', weight: i < 2 ? 700 : undefined });
  });

  f.beat(5);
  const my = Y0 + 4 * RH + 8;
  f.text(20, my + 14, 'llamadas al modelo', { size: 11.5, hue: 'plum', weight: 700 });
  f.text(20, my + 40, 'checkpoints', { size: 11.5, hue: 'teal', weight: 700 });
  const made = [history.filter(s => s <= 0), [], [], history.filter(s => s > 0)];
  COLS.forEach((c, k) => {
    f.text(c.x + c.w / 2, my + 14, String(perCall[c.key]), { size: 12, anchor: 'middle', hue: 'plum', weight: 700 });
    const steps = made[k];
    f.text(c.x + c.w / 2, my + 40, steps.length ? `step ${steps.sort((a, b) => a - b).join(', step ')}` : 'ninguno', { size: 11, anchor: 'middle', hue: steps.length ? 'teal' : 'ink-mute' });
  });
  f.text(334 + 73, my + 56, 'respuestas guardadas como writes', { size: 11, serif: true, hue: 'ink-soft', anchor: 'middle' });
  f.text(334 + 73, my + 70, 'en el checkpoint del step 0', { size: 11, serif: true, hue: 'ink-soft', anchor: 'middle' });

  f.beat(0);
  const ky = 486;
  f.rect(20, ky - 11, 22, 14, { hue: 'amber' });
  f.text(48, ky, 'se detiene en un interrupt', { size: 11, serif: true, hue: 'ink-soft' });
  f.rect(220, ky - 11, 22, 14, { hue: 'teal' });
  f.text(248, ky, 'termina', { size: 11, serif: true, hue: 'ink-soft' });
  f.rect(340, ky - 11, 22, 14, { hue: 'teal', dash: 'dashed' });
  f.text(368, ky, 'writes reaplicadas, sin run', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, ky + 22, `list: la lista de resume al entrar, ${total} llamadas al modelo para cinco prompts en total`, { size: 11, serif: true, hue: 'ink-soft' });
});
