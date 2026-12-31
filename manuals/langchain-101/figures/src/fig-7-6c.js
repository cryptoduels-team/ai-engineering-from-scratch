'use strict';

const { figure } = require('../../../_shared/figkit.js');

const lanes = [
  { x: 80, name: 'tu código', hue: 'violet' },
  { x: 232, name: 'traceable', hue: 'blue' },
  { x: 392, name: 'callbacks', hue: 'blue' },
  { x: 556, name: 'el client', hue: 'olive' },
];
const rows = [
  [0, 1, 'call', 'pipeline() in "local"', 'una función traceable'],
  [1, 0, 'reply', 'RunTree a on_end', 'guardado en memoria, 0 requests'],
  [0, 2, 'call', 'agent.invoke() in "local"', 'código LangChain'],
  [2, 2, 'state', 'tracing activo: local=true', 'LangChainTracer agregado'],
  [2, 3, 'fail', 'POST /runs 7, PATCH 7', 'enviado, aunque local'],
  [0, 2, 'call', 'invoke() in enabled=False', 'inside collect_runs()'],
  [2, 0, 'reply', '4 runs en traced_runs', 'guardado en memoria, 0 requests'],
];

module.exports = figure('fig-7-6c', {
  height: 420,
  title: 'Qué guarda tracing_context(enabled="local") y qué envía',
  desc: 'Cuatro líneas de vida: tu código, el wrapper traceable de langsmith, el callback manager de LangChain, y el cliente de LangSmith. Una función traceable dentro de tracing_context con enabled en local construye un árbol de ejecución y se lo da a on_end, y el cliente no recibe ninguna petición. Un agent.invoke dentro del mismo contexto pone tracing en activo, porque el callback manager trata el string local como true y agrega un LangChainTracer, que envía POST /runs 7 veces y PATCH 7 veces. El mismo invoke dentro de tracing_context con enabled en False y dentro de collect_runs guarda cuatro ejecuciones raíz en memoria y no envía nada.',
}, f => {
  for (const lane of lanes) {
    f.box({ x: lane.x, y: 10, w: 116, h: 30, hue: lane.hue, title: lane.name, titleSize: 12, anchor: 'middle' });
    f.lifeline(lane.x, 40, 408);
  }
  rows.forEach(([from, to, style, label, note], index) => {
    const y = 80 + index * 48;
    f.step(16, y, index + 1);
    const x1 = lanes[from].x;
    const x2 = lanes[to].x;
    if (from === to) {
      f.path(`M${x1} ${y - 8} H${x1 + 30} V${y + 8} H${x1 + 1}`, { style });
      f.text(x1 + 38, y - 2, label, { size: 11.5, hue: 'amber', knock: true });
      f.text(x1 + 38, y + 13, note, { size: 11, serif: true, hue: 'ink-soft', knock: true });
      return;
    }
    f.arrow([x1, y], [x2 + (x2 > x1 ? -1 : 1), y], { style, label, note, labelX: (x1 + x2) / 2 });
  });
});
