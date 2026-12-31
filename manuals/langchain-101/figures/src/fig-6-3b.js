'use strict';

const fs = require('fs');
const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const gl = require('../../../_shared/graphviz-lite.js');

const capture = fs.readFileSync(path.join(__dirname, '../../capture/out/51-draw-functional.txt'), 'utf8');
const graph = gl.fromCapture(capture, 'get_graph().draw_mermaid()');
const s = gl.summary(graph);
const plan = gl.layout(graph, { top: 44 });
const node = plan.boxes.get('workflow');

module.exports = figure('fig-6-3b', {
  height: plan.bottom + 44,
  title: 'El grafo de un entrypoint',
  desc: `El grafo del entrypoint del workflow, dibujado desde su salida draw_mermaid. Tiene ${s.nodes} nodos: ${s.names.join(', ')}. Una arista simple va de __start__ a workflow y una arista condicional va de workflow a __end__. Las tareas double y ask_human corren dentro del nodo workflow y no están en el grafo.`,
}, f => {
  f.kicker(20, 20, 'get_graph() de un @entrypoint');
  f.text(620, 20, `${s.nodes} nodos, sin nodos de tarea`, { size: 11, anchor: 'end', hue: 'ink-soft' });
  gl.draw(f, plan);
  f.text(node.x + node.w + 20, node.y + 16, 'double y ask_human corren aquí', { size: 11, serif: true, hue: 'ink-soft' });
  gl.legend(f, plan.bottom + 30, { plain: 'arista plain', conditional: 'conditional, elegida en tiempo de run' });
});
