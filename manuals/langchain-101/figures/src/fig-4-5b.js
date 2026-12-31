'use strict';

const fs = require('fs');
const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const gl = require('../../../_shared/graphviz-lite.js');

const capture = fs.readFileSync(path.join(__dirname, '../../capture/out/49-draw-middleware.txt'), 'utf8');
const graph = gl.fromCapture(capture, 'get_graph().draw_mermaid()');
const s = gl.summary(graph);
const hooks = s.names.filter(name => name.includes('.'));
const hue = node => (node.id === 'model' ? 'plum' : node.id === 'tools' ? 'green' : node.id.includes('.') ? 'blue' : 'indigo');
const plan = gl.layout(graph, { top: 40, hue });

module.exports = figure('fig-4-5b', {
  height: plan.bottom + 40,
  title: 'El grafo de los middlewares A, B y C',
  desc: `El grafo compilado de create_agent con tools=[add] y middleware=[A, B, C], dibujado desde su salida draw_mermaid. Tiene ${s.nodes} nodos, ${hooks.length} de ellos nodos de hook, y ${s.edges} aristas, ${s.conditional} de ellas condicionales. Los hooks before corren A, B, C desde arriba. Los hooks after_model corren C, B, A debajo de model. A.after_model tiene tres aristas condicionales: a tools, a C.after_agent, y de vuelta a A.before_model. tools vuelve a A.before_model.`,
}, f => {
  f.kicker(20, 18, 'get_graph() del agente');
  f.text(620, 18, `${s.nodes} nodos, ${hooks.length} de ellos hooks`, { size: 11, anchor: 'end', hue: 'ink-soft' });
  gl.draw(f, plan);
  gl.legend(f, plan.bottom + 28, { plain: 'arista plain', conditional: 'conditional, elegida en tiempo de run' });
});
