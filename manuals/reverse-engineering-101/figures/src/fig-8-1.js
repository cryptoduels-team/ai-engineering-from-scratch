'use strict';

const { figure } = require('../../../_shared/figkit.js');

const lanes = [
  { x: 110, title: 'client', sub: 're101-capture 1.0.0', hue: 'grey' },
  { x: 320, title: 'rea mcp', sub: 'rea-agents 6.7.0, stdio', hue: 'blue' },
  { x: 530, title: 'Ghidra 12.1.4', sub: 'headless, proyecto nuevo', hue: 'violet' },
];
const rows = [
  [0, 1, 'call', 'initialize', 'protocolVersion 2025-06-18'],
  [1, 0, 'reply', 'rea 6.7.0, tools, prompts', 'instrucciones para el model'],
  [0, 1, 'call', 'tools/list', ''],
  [1, 0, 'reply', '207 tools', '284 ms'],
  [0, 1, 'call', 'open_binary ledger-arm64-O1', 'provider_id ghidra'],
  [1, 0, 'reply', 'mach-o arm64, 1,632 ms', 'install verificado, sin import aún'],
  [0, 1, 'call', 'list_procedures', 'la primera llamada con Ghidra detrás'],
  [1, 2, 'model', 'import, auto-analysis, bridge', 'deadline 330,000 ms'],
  [2, 1, 'reply', 'ready', 'un Program importado'],
  [1, 0, 'reply', '13 procedures, 6,349 ms', ''],
  [0, 1, 'call', 'procedure_assembly _grade', ''],
  [1, 0, 'reply', '15 instructions, 4 ms', 'servido desde la sesión'],
  [0, 1, 'call', 'close_binary', ''],
  [1, 2, 'effect', 'shutdown, delete project', 'proyecto efímero eliminado'],
  [1, 0, 'reply', 'result null, 491 ms', ''],
];

module.exports = figure('fig-8-1', {
  height: 666,
  title: 'Una conexión de initialize a close_binary',
  desc: 'Tres líneas de vida: el client de la captura re101-capture 1.0.0, rea mcp de rea-agents 6.7.0 por stdio y Ghidra 12.1.4 headless con un proyecto nuevo. Quince intercambios numerados: initialize con protocolVersion 2025-06-18 y la respuesta que nombra rea 6.7.0 con tools y prompts; tools/list y la respuesta de 207 tools en 284 ms; open_binary sobre ledger-arm64-O1 con provider_id ghidra, respondido mach-o arm64 en 1,632 ms tras las comprobaciones de install y antes de cualquier import; list_procedures, que hace que rea arranque el import de Ghidra, el auto-analysis y el bridge bajo su deadline de 330,000 ms, Ghidra reporta ready, y la respuesta lista 13 procedures tras 6,349 ms; procedure_assembly para _grade respondido con 15 instructions en 4 ms desde la sesión; y close_binary, que apaga Ghidra y elimina el proyecto efímero, respondido result null en 491 ms.',
}, f => {
  for (const lane of lanes) {
    f.box({ x: lane.x - 85, y: 8, w: 170, h: 40, hue: lane.hue, title: lane.title, sub: lane.sub, titleSize: 12 });
    f.lifeline(lane.x, 48, 658);
  }
  rows.forEach(([from, to, style, label, note], index) => {
    const y = 80 + index * 38;
    f.beat(index + 1);
    f.step(16, y, index + 1, { hue: style === 'model' ? 'violet' : undefined });
    const x1 = lanes[from].x;
    const x2 = lanes[to].x;
    f.arrow([x1, y], [x2 + (x2 > x1 ? -1 : 1), y], { style, label, note: note || undefined });
  });
});