'use strict';

const { figure } = require('../../../_shared/figkit.js');

const lanes = [
  { x: 110, name: 'AGENT', hue: 'plum' },
  { x: 260, name: 'REA MCP', hue: 'blue' },
  { x: 410, name: 'GHIDRA CLIENT', hue: 'violet' },
  { x: 560, name: 'JAVA BRIDGE', hue: 'violet' },
];
const rows = [
  [0, 1, 'call', 'open_binary', 'unos 1.6 s de comprobaciones de preparación, sin import aún'],
  [1, 0, 'reply', 'mach-o executable arm64', null],
  [0, 1, 'call', 'list_procedures', null],
  [1, 2, 'call', 'start()', 'raíz rea-ghidra-*, bridge.sock'],
  [2, 3, 'call', 'AnalyzeHeadless -import', '-readOnly -deleteProject -postScript'],
  [3, 2, 'reply', 'ping ok', 'analysis_complete true, token verificado'],
  [2, 3, 'call', '{id, token, method, params}', 'una línea JSON en el socket'],
  [3, 2, 'reply', '{id, ok true, result}', '13 funciones, 4 externas'],
  [1, 0, 'reply', 'Evidence ev_3c6350b2', 'de 5 a 7 s, import más auto-análisis'],
  [0, 1, 'call', 'procedure_assembly _grade', 'menos de 100 ms en el mismo socket'],
];

module.exports = figure('fig-4-1', {
  height: 486,
  title: 'Una apertura y tres preguntas por MCP',
  desc: 'Cuatro líneas de vida: el agent, el servidor rea MCP, el client de Ghidra dentro de rea y el bridge de Java dentro de analyzeHeadless. open_binary responde en unos 1.6 segundos tras las comprobaciones de preparación del proveedor, sin import headless todavía. list_procedures hace que el client arranque: una raíz privada de runtime, un socket Unix, una copia hasheada del objetivo, luego java con AnalyzeHeadless, -import, -readOnly y -deleteProject, luego un handshake ping, luego una línea de petición JSON y una respuesta. El Evidence regresa tras 5 a 7 segundos. procedure_assembly sobre el mismo socket toma menos de 100 ms.',
}, f => {
  for (const lane of lanes) {
    f.box({ x: lane.x, y: 10, w: 124, h: 30, hue: lane.hue, title: lane.name, titleSize: 12, anchor: 'middle' });
    f.lifeline(lane.x, 40, 470);
  }
  rows.forEach(([from, to, style, label, note], index) => {
    const y = 76 + index * 42;
    f.step(24, y, index + 1);
    const x1 = lanes[from].x;
    const x2 = lanes[to].x;
    const options = { style, label, labelX: (x1 + x2) / 2 };
    if (note) options.note = note;
    f.arrow([x1, y], [x2 + (x2 > x1 ? -1 : 1), y], options);
  });
});