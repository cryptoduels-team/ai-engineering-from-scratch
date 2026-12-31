'use strict';

const fs = require('fs');
const path = require('path');
const { figure, color } = require('../../../_shared/figkit.js');

const text = fs.readFileSync(path.join(__dirname, '../../capture/out/09-middleware-order.txt'), 'utf8');
const list = heading => {
  const at = text.indexOf('[', text.indexOf(heading));
  return JSON.parse(text.slice(at, text.indexOf('\n]', at) + 2));
};
const events = list('## hook order for one tool round trip').map((raw, index) => {
  const line = raw.trim();
  if (line === 'model called') return { index, lane: 3, kind: 'model', name: line };
  const [, who, hook, edge, tool] = /^([A-Z])\.(\w+)(?: (enter|exit))?(?: (\w+))?$/.exec(line);
  return { index, lane: 'ABC'.indexOf(who), who, hook, edge, tool, name: line };
});
const edges = list('## edges');
const after = from => edges.map(e => e.split(' -> ')).filter(([a]) => a === from).map(([, b]) => b);
const chain = ['C.before_model'];
for (;;) {
  const next = after(chain[chain.length - 1]).find(name => name === 'model' || name.endsWith('after_model'));
  if (!next) break;
  chain.push(next);
}

const phases = [];
for (const event of events) {
  const kind = event.kind === 'model' ? 'wrap_model_call' : event.hook;
  const last = phases[phases.length - 1];
  if (last && last.kind === kind) last.end = event.index;
  else phases.push({ kind, start: event.index, end: event.index });
}

const X0 = 104;
const PITCH = (618 - X0) / events.length;
const px = i => X0 + (i + 0.5) * PITCH;
const LANES = [92, 128, 164, 200];
const LANE_NAMES = ['A', 'B', 'C', 'modelo, tool'];

module.exports = figure('fig-4-5', {
  height: 452,
  title: 'El orden de los hooks de tres middlewares',
  desc: `Una traza de las ${events.length} llamadas a hook que middleware=[A, B, C] registró en una ida y vuelta de herramienta, leída de izquierda a derecha. Tres carriles, A, B y C, y un cuarto carril para el modelo y la herramienta. Cada punto es un nodo hook. Cada barra es un hook de envoltura, desde su enter hasta su exit. ${phases.length} fases numeradas corren arriba: before_agent A B C, before_model A B C, wrap_model_call entró A B C con el modelo adentro y salió C B A, after_model C B A, wrap_tool_call entró A B C alrededor de la herramienta add y salió C B A, el mismo pase del modelo otra vez, y after_agent C B A. Las barras de A son las más largas, así que A es la capa externa. Debajo de la traza, las aristas del grafo leídas del agente compilado: ${chain.join(' a ')}.`,
}, f => {
  f.kicker(20, 18, `${events.length} llamadas a hook en el orden en que corrieron`);
  phases.forEach((phase, n) => {
    const x1 = px(phase.start) - PITCH * 0.4;
    const x2 = px(phase.end) + PITCH * 0.4;
    f.rule(x1, 52, x2, 52, { hue: 'ink-mute' });
    f.rule(x1, 48, x1, 56, { hue: 'ink-mute' });
    f.rule(x2, 48, x2, 56, { hue: 'ink-mute' });
    f.step((x1 + x2) / 2, 36, n + 1, { hue: phase.kind.startsWith('wrap') ? 'blue' : 'indigo' });
  });
  LANES.forEach((y, lane) => {
    f.text(20, y + 4, LANE_NAMES[lane], { size: 11.5, weight: 700, hue: lane < 3 ? 'blue' : 'plum' });
    f.rule(X0, y, 618, y, { opacity: 0.3 });
  });

  const open = {};
  events.forEach(event => {
    const x = px(event.index);
    if (event.kind === 'model') {
      f.dot(x, LANES[3], { hue: 'plum', r: 4.5 });
      return;
    }
    const y = LANES[event.lane];
    if (event.edge === 'enter') {
      open[event.who] = event;
      if (event.tool && events[event.index + 1].edge === 'exit') f.dot(x + PITCH / 2, LANES[3], { hue: 'green', r: 4.5 });
      return;
    }
    if (event.edge === 'exit') {
      const start = px(open[event.who].index);
      const tool = open[event.who].hook === 'wrap_tool_call';
      f.rect(start - 3, y - 6, x - start + 6, 12, { fill: color(tool ? 'green-fill' : 'blue-fill'), stroke: color(tool ? 'green-ink' : 'blue-ink') });
      return;
    }
    const before = event.hook.startsWith('before');
    f.emit(`<circle cx="${x.toFixed(1)}" cy="${y}" r="4" fill="${before ? color('indigo-ink') : color('panel')}" stroke="${color('indigo-ink')}" stroke-width="1.4"/>`);
  });

  const key = phases.map((phase, n) => {
    const names = events.slice(phase.start, phase.end + 1).filter(e => e.who && e.edge !== 'exit').map(e => e.who).join(' ');
    return `${n + 1} ${phase.kind}${names ? `: ${names}` : ''}`;
  });
  f.kicker(20, 238, 'fases');
  key.forEach((line, i) => f.text(20 + (i % 3) * 206, 258 + Math.floor(i / 3) * 18, line, { size: 11, hue: 'ink-soft' }));

  const legendY = 330;
  f.emit(`<circle cx="26" cy="${legendY - 4}" r="4" fill="${color('indigo-ink')}" stroke="${color('indigo-ink')}" stroke-width="1.4"/>`);
  f.text(36, legendY, 'nodo hook before_', { size: 11, serif: true, hue: 'ink-soft' });
  f.emit(`<circle cx="176" cy="${legendY - 4}" r="4" fill="${color('panel')}" stroke="${color('indigo-ink')}" stroke-width="1.4"/>`);
  f.text(186, legendY, 'nodo hook after_', { size: 11, serif: true, hue: 'ink-soft' });
  f.rect(316, legendY - 10, 22, 12, { hue: 'blue' });
  f.text(344, legendY, 'wrap_model_call', { size: 11, serif: true, hue: 'ink-soft' });
  f.rect(470, legendY - 10, 22, 12, { hue: 'green' });
  f.text(498, legendY, 'wrap_tool_call', { size: 11, serif: true, hue: 'ink-soft' });

  f.kicker(20, 372, 'aristas del grafo alrededor del nodo model');
  chain.forEach((node, i) => {
    const x = 20 + i * 122;
    f.box({ x, y: 386, w: 100, h: 26, hue: node === 'model' ? 'indigo' : 'blue', title: node, titleSize: 11, pad: 2 });
    if (i < chain.length - 1) f.arrow([x + 100, 399], [x + 121, 399], { style: 'call' });
  });
  f.text(20, 436, 'Cada hook after_model es su propio nodo, y las aristas corren en reversa del orden de la lista.', { size: 11, serif: true, hue: 'ink-soft' });
});
