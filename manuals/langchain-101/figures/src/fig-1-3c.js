'use strict';

const fs = require('fs');
const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const gl = require('../../../_shared/graphviz-lite.js');

const capture = fs.readFileSync(path.join(__dirname, '../../capture/out/48-draw-agent.txt'), 'utf8');
const graph = gl.fromCapture(capture, 'get_graph().draw_mermaid()');
const s = gl.summary(graph);
const hue = node => (node.id === 'model' ? 'plum' : node.id === 'tools' ? 'green' : 'indigo');
const plan = gl.layout(graph, { top: 44, hue });

module.exports = figure('fig-1-3c', {
  height: plan.bottom + 44,
  title: 'El grafo del agente en esta ejecución',
  desc: `El grafo compilado de create_agent con una herramienta, dibujado desde su salida draw_mermaid. Tiene ${s.nodes} nodos: ${s.names.join(', ')}. Una arista simple va de __start__ a model. Tres aristas condicionales van de model a tools, de model a __end__, y de tools de vuelta a model. El nodo tools lista la herramienta add.`,
}, f => {
  f.kicker(20, 20, 'el grafo compilado');
  f.text(620, 20, `${s.nodes} nodos, ${s.plain} arista simple, ${s.conditional} condicional`, { size: 11, anchor: 'end', hue: 'ink-soft' });
  gl.draw(f, plan);
  gl.legend(f, plan.bottom + 30, { plain: 'arista plain', conditional: 'conditional, elegida en tiempo de run' });
});
