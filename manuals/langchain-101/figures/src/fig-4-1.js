'use strict';

const fs = require('fs');
const path = require('path');
const { figure } = require('../../../_shared/figkit.js');

const out = name => fs.readFileSync(path.join(__dirname, '../../capture/out', name), 'utf8');
const list = (text, heading) => {
  const at = text.indexOf('\n[', text.indexOf(heading)) + 1;
  return JSON.parse(text.slice(at, text.indexOf('\n]', at) + 2));
};
const agent = out('05-agent-graph.txt');
const bare = list(agent, '## a graph with no tools');
const withTools = list(agent, '## nodes');
const config = JSON.parse(/agent\.config:\n(\{[\s\S]*?\n\})/.exec(agent)[1]);
const streamMode = /agent\.stream_mode = '(\w+)'/.exec(agent)[1];
const order = out('09-middleware-order.txt');
const mwNodes = list(order, '## middleware=[A, B, C], graph nodes');
const mwEdges = list(order, '## edges').map(e => e.split(' -> '));
const fanOut = name => mwEdges.filter(([a]) => a === name).length;
const hooks = mwNodes.filter(name => name.includes('.'));

const GRID = [
  ['__start__', 'A.before_agent', 'B.before_agent', 'C.before_agent'],
  ['A.before_model', 'B.before_model', 'C.before_model', 'model'],
  ['tools', 'A.after_model', 'B.after_model', 'C.after_model'],
  ['C.after_agent', 'B.after_agent', 'A.after_agent', '__end__'],
];
const missing = mwNodes.filter(name => !GRID.flat().includes(name));
if (missing.length) throw new Error(`fig-4-1: nodes not placed: ${missing.join(', ')}`);
const COLX = [20, 172, 324, 476];
const W = 130;
const H = 24;
const ROW0 = 228;
const PITCH = 54;
const at = name => {
  const r = GRID.findIndex(row => row.includes(name));
  const c = GRID[r].indexOf(name);
  return { r, c, x: COLX[c], y: ROW0 + r * PITCH, cx: COLX[c] + W / 2 };
};
const hueOf = name => (name === 'model' ? 'plum' : name === 'tools' ? 'green' : name.startsWith('__') ? 'grey' : 'blue');

const agentEdges = list(agent, '## edges').map(e => ({ from: e.split(' -> ')[0], to: e.split(' -> ')[1].replace(' (conditional)', ''), conditional: e.includes('(conditional)') }));
const small = (f, y, nodes, label, edges) => {
  f.text(20, y - 8, label, { size: 11.5, weight: 700, hue: 'violet' });
  f.text(620, y - 8, `${nodes.length} nodos`, { size: 11, anchor: 'end', hue: 'ink-soft' });
  const x = name => 20 + nodes.indexOf(name) * 140;
  nodes.forEach(name => f.box({ x: x(name), y, w: 104, h: H, hue: hueOf(name), title: name, titleSize: 11, pad: 2 }));
  for (const e of edges) {
    const style = { style: e.conditional ? 'state' : 'call' };
    const a = x(e.from);
    const b = x(e.to);
    if (Math.abs(b - a) === 140) {
      const lane = b > a ? -5 : 5;
      f.arrow([b > a ? a + 104 : a, y + H / 2 + (e.conditional ? lane : 0)], [b > a ? b - 1 : b + 105, y + H / 2 + (e.conditional ? lane : 0)], style);
    } else {
      f.path(`M${a + 72} ${y + H} V${y + H + 12} H${b + 52} V${y + H + 1}`, style);
    }
  }
};

module.exports = figure('fig-4-1', {
  height: 512,
  title: 'Qué construye cada argumento de create_agent',
  desc: `Tres grafos compilados leídos del kit de captura. create_agent con un modelo y sin tools tiene ${bare.length} nodos: ${bare.join(', ')}. Agregar tools=[add] agrega el nodo tools, ${withTools.length} nodos. Agregar middleware=[A, B, C] con los cuatro hooks de nodo agrega ${hooks.length} nodos de hook, ${mwNodes.length} en total, dibujado como una cuadrícula con las ${mwEdges.length} aristas del grafo: los hooks before corren A, B, C, los hooks after_model corren C, B, A, y A.after_model enruta a tools, de vuelta a A.before_model, o a los hooks after_agent. Una arista ámbar punteada sale de un nodo con más de un nodo next. system_prompt y response_format no agregan ningún nodo. Cambian cada petición dentro del nodo model. Cada agente recibe el config recursion_limit ${config.recursion_limit} y stream_mode ${streamMode}.`,
}, f => {
  f.kicker(20, 18, 'los nodos del grafo compilado');
  small(f, 50, bare, 'create_agent(model)', [{ from: bare[0], to: bare[1] }, { from: bare[1], to: bare[2] }]);
  small(f, 114, withTools, 'create_agent(model, tools=[add])', agentEdges);
  f.text(20, 170, 'un grafo sin tools tiene un solo nodo next después de model. Tools agrega el nodo tools y una decisión.', { size: 11, serif: true, hue: 'ink-soft' });

  f.text(20, 204, 'create_agent(model, tools=[add], middleware=[A, B, C])', { size: 11.5, weight: 700, hue: 'violet' });
  f.text(620, 204, `${mwNodes.length} nodos, ${hooks.length} de ellos hooks`, { size: 11, anchor: 'end', hue: 'ink-soft' });
  for (const name of mwNodes) {
    const p = at(name);
    f.box({ x: p.x, y: p.y, w: W, h: H, hue: hueOf(name), title: name, titleSize: 11, pad: 2, weight: name.includes('.') ? 400 : 700 });
  }
  const into = {};
  for (const [from, to] of mwEdges) {
    const a = at(from);
    const b = at(to);
    const style = { style: fanOut(from) > 1 ? 'state' : 'call' };
    into[to] = (into[to] || 0) + 1;
    const shift = (into[to] - 1) * 14 - 14;
    if (a.r === b.r) {
      const right = b.c > a.c;
      f.arrow([right ? a.x + W : a.x, a.y + H / 2], [right ? b.x - 1 : b.x + W + 1, b.y + H / 2], style);
    } else if (a.c === b.c) {
      const down = b.r > a.r;
      f.arrow([a.cx, down ? a.y + H : a.y], [a.cx, down ? b.y - 1 : b.y + H + 1], style);
    } else {
      const down = b.r > a.r;
      const mid = down ? a.y + H + (PITCH - H) / 2 : a.y - (PITCH - H) / 2;
      const tx = b.cx + shift;
      f.path(`M${a.cx} ${down ? a.y + H : a.y} V${mid} H${tx} V${down ? b.y - 1 : b.y + H + 1}`, style);
    }
  }
  f.text(20, 464, 'Sólido: el único nodo next. Ámbar punteado: arista condicional, el next se elige en tiempo de ejecución.', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 482, 'system_prompt y response_format no agregan nodo: cambian cada petición dentro de model.', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 500, `Cada agente también recibe recursion_limit ${config.recursion_limit} y stream_mode ${streamMode} en su config.`, { size: 11, serif: true, hue: 'ink-soft' });
});
