'use strict';

const fs = require('fs');
const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const gl = require('../../../_shared/graphviz-lite.js');

const capture = fs.readFileSync(path.join(__dirname, '../../capture/out/53-draw-deep-agent.txt'), 'utf8');
const graph = gl.fromCapture(capture, 'get_graph().draw_mermaid()');
const s = gl.summary(graph);
const tools = graph.nodes.get('tools').meta.replace(/^__tools = /, '').split(', ');
const hue = node => (node.id === 'model' ? 'plum' : node.id === 'tools' ? 'green' : node.id.includes('.') ? 'blue' : 'indigo');
const plan = gl.layout(graph, { top: 44, hue, metaMax: 250 });
const loops = graph.edges.filter(e => e.from === e.to).map(e => e.from);

module.exports = figure('fig-7-4e', {
  height: plan.bottom + 44,
  title: 'El grafo de un deep agent',
  desc: `El grafo compilado de create_deep_agent con tools=[add], dibujado desde su salida draw_mermaid. Tiene ${s.nodes} nodos. PatchToolCallsMiddleware.before_agent corre antes de model, y _ParentNotifierMiddleware.after_agent corre antes del final. El nodo tools guarda ${tools.length} tools: ${tools.join(', ')}. El nodo ${loops.join(', ')} también tiene una arista conditional de vuelta a sí mismo.`,
}, f => {
  f.kicker(20, 20, 'get_graph() de create_deep_agent');
  f.text(620, 20, `${s.nodes} nodos, ${tools.length} tools`, { size: 11, anchor: 'end', hue: 'ink-soft' });
  gl.draw(f, plan);
  gl.legend(f, plan.bottom + 30, { plain: 'arista plain', conditional: 'conditional, elegida en tiempo de run' });
});
