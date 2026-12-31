'use strict';

const fs = require('fs');
const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const gl = require('../../../_shared/graphviz-lite.js');

const capture = fs.readFileSync(path.join(__dirname, '../../capture/out/50-draw-fanout.txt'), 'utf8');
const graph = gl.fromCapture(capture, 'get_graph().draw_mermaid()');
const s = gl.summary(graph);
const plan = gl.layout(graph, { top: 44 });
const cond = graph.edges.filter(e => e.conditional).map(e => `${e.from} a ${e.to}`);

module.exports = figure('fig-6-2b', {
  height: plan.bottom + 44,
  title: 'El grafo de chistes como lo dibuja LangGraph',
  desc: `El grafo de chistes compilado dibujado desde su salida draw_mermaid, de arriba abajo. Tiene ${s.nodes} nodos y ${s.edges} aristas. Las ${s.conditional} aristas condicionales son ${cond.join(', ')}. La arista desde plan viene de add_conditional_edges con Send. Las dos aristas desde pick vienen del tipo de retorno Command de pick, sin ninguna llamada a add_edge.`,
}, f => {
  f.kicker(20, 20, 'get_graph().draw_mermaid()');
  f.text(620, 20, `${s.plain} aristas simples, ${s.conditional} condicionales`, { size: 11, anchor: 'end', hue: 'ink-soft' });
  gl.draw(f, plan);
  const plan_ = plan.boxes.get('plan');
  const pick = plan.boxes.get('pick');
  f.text(plan_.x + plan_.w / 2 + 14, plan_.y + plan_.h + 13, 'Send: una tarea write_joke por cada subject', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(pick.x + pick.w + 16, pick.y + 16, 'pick devuelve un Command', { size: 11, serif: true, hue: 'ink-soft' });
  gl.legend(f, plan.bottom + 30, { plain: 'arista plain', conditional: 'conditional, elegida en tiempo de run' });
});
