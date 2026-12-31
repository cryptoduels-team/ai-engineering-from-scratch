'use strict';

const path = require('path');
const { figure, color } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const data = load(path.join(__dirname, '../../capture/lab/summary/agent-server-x86.json'));
const X0 = 150;
const SCALE = 64;
const px = t => X0 + t * SCALE;
const order = ['reject', 'enqueue', 'interrupt', 'rollback'];
const notes = {
  reject: 'B rechazada, HTTP 409',
  enqueue: 'B espera a A, luego corre',
  interrupt: 'A interrumpida, su nodo perdido',
  rollback: 'A eliminada, B corre sola',
};

function spans(events, label) {
  const out = [];
  for (const node of ['first', 'second']) {
    const start = events.find(e => e.label === label && e.ev === `${node}_start`);
    if (!start) continue;
    const end = events.find(e => e.label === label && e.ev === `${node}_end`);
    out.push({ node, start: start.dt, end: end ? end.dt : null });
  }
  return out;
}

module.exports = figure('fig-8-1b', {
  height: 396,
  title: 'Los nodos de la ejecución A y la ejecución B bajo cada estrategia multitask',
  desc: 'Cuatro pistas en un eje de tiempo de 0 a 7 segundos, un thread cada una bajo langgraph dev en el guest servidor x86. La ejecución A corre dos nodos de 2 s cada uno, y la ejecución B, enviada como 1 s después en el mismo thread, corre dos nodos de 1 s cada uno. Bajo reject, B se rechaza con HTTP 409 y A termina. Bajo enqueue, B empieza cuando A termina en 4.8 s. Bajo interrupt, B empieza en 1.0 s, y el primer nodo de A nunca termina. Bajo rollback, el primer nodo de A empieza justo antes de que se envíe B, B empieza en 1.0 s, y A se elimina.',
}, f => {
  const LANE = 136;
  f.rule(px(1.0), 30, px(1.0), 318, { hue: 'rose', dash: 'dashed', width: 1.4 });
  f.text(px(1.0), 22, 'ejecución B enviada', { size: 11, hue: 'rose', anchor: 'middle', weight: 700 });
  order.forEach((strategy, i) => {
    const row = data.double_texting.find(r => r.strategy === strategy);
    const y = 46 + i * 70;
    f.beat(i + 1);
    f.kicker(20, y, strategy);
    f.text(20, y + 16, notes[strategy], { size: 11, serif: true, hue: 'ink-soft' });
    f.text(LANE, y + 34, 'A', { size: 11, weight: 700, anchor: 'end', hue: 'amber' });
    f.text(LANE, y + 54, 'B', { size: 11, weight: 700, anchor: 'end', hue: 'amber' });
    f.rule(px(0), y + 30, px(7), y + 30, { opacity: 0.25 });
    f.rule(px(0), y + 50, px(7), y + 50, { opacity: 0.25 });
    for (const s of spans(row.node_events, `${strategy}-A`)) {
      if (s.end === null) {
        const w = Math.max(px(1.0) - px(s.start), 8);
        f.rect(px(s.start), y + 22, w, 16, { fill: 'none', stroke: color('rose-ink'), dash: 'dashed' });
        f.text(Math.max(px(1.0), px(s.start) + w) + 10, y + 34, `el nodo ${s.node} de A nunca escribió`, { size: 11, hue: 'rose', knock: true });
      } else {
        f.rect(px(s.start), y + 22, px(s.end) - px(s.start) - 2, 16, { fill: color('amber-ink'), stroke: 'none' });
        f.text((px(s.start) + px(s.end)) / 2, y + 34, s.node, { size: 11, hue: 'paper', anchor: 'middle' });
      }
    }
    if (strategy === 'reject') f.text(px(1.0) + 6, y + 54, '409, nada corrió', { size: 11, hue: 'rose', knock: true });
    for (const s of spans(row.node_events, `${strategy}-B`)) {
      f.rect(px(s.start), y + 42, px(s.end) - px(s.start) - 2, 16, { fill: color('amber-fill'), stroke: color('amber-ink') });
      f.text((px(s.start) + px(s.end)) / 2, y + 54, s.node, { size: 11, hue: 'amber', anchor: 'middle' });
    }
  });
  f.beat(0);
  f.rule(px(0), 326, px(7), 326, { hue: 'ink' });
  for (let t = 0; t <= 7; t += 1) {
    f.rule(px(t), 322, px(t), 330, { hue: 'ink' });
    f.text(px(t), 344, `${t} s`, { size: 11, anchor: 'middle', hue: 'ink-soft' });
  }
  f.text(20, 370, 'Pista A: nodos de la ejecución A, llenos. Pista B: nodos de la B, delineados. Rosa punteado: un nodo', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 386, 'de A que empezó y nunca escribió. Los tiempos son de los eventos de nodo, una ejecución cada uno.', { size: 11, serif: true, hue: 'ink-soft' });
});
