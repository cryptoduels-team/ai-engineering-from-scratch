'use strict';

const fs = require('fs');
const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const gl = require('../../../_shared/graphviz-lite.js');

const capture = fs.readFileSync(path.join(__dirname, '../../capture/out/52-draw-subgraph.txt'), 'utf8');
const flat = gl.fromCapture(capture, 'get_graph().draw_mermaid()');
const xray = gl.fromCapture(capture, 'get_graph(xray=True).draw_mermaid()');
const a = gl.summary(flat);
const b = gl.summary(xray);
const left = gl.layout(flat, { top: 64, center: 160 });
const right = gl.layout(xray, { top: 64, center: 440 });
const bottom = Math.max(left.bottom, right.bottom);

module.exports = figure('fig-6-7b', {
  height: bottom + 44,
  title: 'Un grafo parent, dibujado con y sin xray',
  desc: `El grafo parent del ejemplo de subgraph, dibujado dos veces desde la salida draw_mermaid. get_graph() tiene ${a.nodes} nodos y muestra el subgraph como un nodo llamado inner. get_graph(xray=True) tiene ${b.nodes} nodos. Dibuja el subgraph como una caja llamada inner alrededor de sus nodos ${[...xray.clusters.get('inner')].join(' y ')}, y las aristas del parent van a inner:shout y salen de inner:ask_ok.`,
}, f => {
  f.kicker(20, 20, 'get_graph()');
  f.kicker(300, 20, 'get_graph(xray=True)');
  f.text(20, 40, `${a.nodes} nodos, inner es un nodo`, { size: 11, serif: true, hue: 'ink-soft' });
  f.text(300, 40, `${b.nodes} nodos, el subgraph abierto`, { size: 11, serif: true, hue: 'ink-soft' });
  f.rule(280, 12, 280, bottom + 4, { dash: 'dotted' });
  gl.draw(f, left);
  gl.draw(f, right);
  gl.legend(f, bottom + 30, { plain: 'arista plain', conditional: 'conditional, elegida en tiempo de run' });
});
