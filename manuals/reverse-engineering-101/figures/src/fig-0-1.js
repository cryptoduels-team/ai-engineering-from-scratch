'use strict';

const { figure } = require('../../../_shared/figkit.js');

const lanes = [
  { title: 'agent', sub: 're101-capture', hue: 'plum' },
  { title: 'rea mcp', sub: 'server 6.7.0', hue: 'indigo' },
  { title: 'session', sub: 'BinarySession', hue: 'blue' },
  { title: 'client', sub: 'GhidraClient', hue: 'violet' },
  { title: 'Ghidra', sub: 'JVM headless', hue: 'violet' },
  { title: 'bundle-O1', sub: 'el archivo', hue: 'teal' },
  { title: 'model', sub: 'no registrado', hue: 'plum' },
];
const cx = index => 52 + index * 89;

const rows = [
  [0, 1, 'call', 'tools/call open_binary', 'una llamada · tinta sólida', 125],
  [1, 0, 'reply', 'mach-o, executable, arm64', 'una respuesta · tinta discontinua', 125],
  [0, 1, 'call', 'analyze_function', '_percent_change · una llamada', 125],
  [2, 4, 'effect', 'launch java AnalyzeHeadless', 'un efecto externo · oliva discontinua'],
  [4, 3, 'state', 'analysis_complete: true', 'un cambio de estado · ámbar discontinuo'],
  [1, 0, 'event', 'MCP tool execution completed', 'un evento en stderr · índigo punteado', 125],
  [1, 5, 'write', 'export 178629 bytes, 8 records', 'una escritura duradera · verde azulado sólido'],
  [1, 0, 'fail', 'invalid_request: _nothing', 'un fallo · rosa discontinuo', 125],
  [0, 6, 'model', 'finding cites ev_b492c85e', 'una llamada al modelo · ciruela sólida'],
];

module.exports = figure('fig-0-1', {
  height: 500,
  title: 'Cómo leer una figura de secuencia en este manual',
  desc: 'Siete líneas de vida: el agent del capture kit, el servidor rea MCP 6.7.0, la BinarySession, el GhidraClient, la JVM headless de Ghidra, el archivo bundle exportado y el model del agent. Nueve filas numeradas usan los ocho estilos de flecha: tools/call open_binary como una llamada en tinta sólida, la respuesta mach-o executable arm64 como una respuesta en tinta discontinua, analyze_function para _percent_change como una llamada, el launch de java AnalyzeHeadless como un efecto externo en oliva discontinua, analysis_complete true como un cambio de estado en ámbar discontinuo, la línea de log de stderr MCP tool execution completed como un evento en índigo punteado, el export de 178629 bytes y 8 records como una escritura duradera en verde azulado sólido, invalid_request para _nothing como un fallo en rosa discontinuo, y el finding que cita ev_b492c85e como una llamada al modelo en ciruela sólida.',
}, f => {
  lanes.forEach((lane, index) => {
    f.box({ x: cx(index), y: 8, w: 86, h: 40, hue: lane.hue, title: lane.title, sub: lane.sub, titleSize: 11, anchor: 'middle', pad: 3 });
    f.lifeline(cx(index), 48, 492);
  });
  rows.forEach(([from, to, style, label, note, labelX], index) => {
    const y = 84 + index * 46;
    f.beat(index + 1);
    f.step(16, y, index + 1, { hue: style === 'fail' ? 'rose' : undefined });
    const x1 = cx(from);
    const x2 = cx(to);
    f.arrow([x1, y], [x2 + (x2 > x1 ? -1 : 1), y], { style, label, note, labelX });
  });
});