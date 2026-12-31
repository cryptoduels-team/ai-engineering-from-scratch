'use strict';

const fs = require('fs');
const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const gl = require('../../../_shared/graphviz-lite.js');

const capture = fs.readFileSync(path.join(__dirname, '../../capture/out/54-draw-service-agent.txt'), 'utf8');
const graph = gl.fromCapture(capture, 'get_graph().draw_mermaid()');
const s = gl.summary(graph);
const hooks = s.names.filter(name => name.includes('.'));
const tools = graph.nodes.get('tools').meta.replace(/^__tools = /, '').split(', ');
const hue = node => (node.id === 'model' ? 'plum' : node.id === 'tools' ? 'green' : node.id.includes('.') ? 'blue' : 'indigo');
const plan = gl.layout(graph, { top: 44, hue, metaMax: 240 });

module.exports = figure('fig-9-1b', {
  height: plan.bottom + 44,
  title: 'El grafo del agente del servicio',
  desc: `El grafo compilado de build_agent en el servicio de referencia, dibujado desde su salida draw_mermaid. Tiene ${s.nodes} nodos, ${hooks.length} de ellos nodos de hook: ${hooks.join(', ')}. Los otros middleware solo tienen hooks wrap y no agregan ningún nodo. ModelCallLimitMiddleware puede terminar la ejecución antes de model o después. El nodo tools guarda ${tools.length} herramientas: ${tools.join(', ')}.`,
}, f => {
  f.kicker(20, 20, 'get_graph() de build_agent');
  f.text(620, 20, `${s.nodes} nodos, ${hooks.length} de ellos hooks`, { size: 11, anchor: 'end', hue: 'ink-soft' });
  gl.draw(f, plan);
  gl.legend(f, plan.bottom + 30, { plain: 'arista plain', conditional: 'conditional, elegida en tiempo de run' });
});
