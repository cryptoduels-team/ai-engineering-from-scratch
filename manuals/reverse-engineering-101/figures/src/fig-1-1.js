'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

const rea = [
  { hue: 'blue', title: 'CLI y MCP', sub: ['153 comandos, 207 tools, 6 prompts', 'un BinarySession detrás de ambos'] },
  { hue: 'blue', title: 'BinarySession', sub: ['un objetivo, un proveedor ligado', 'el registry elige, nunca reemplaza'] },
  { hue: 'teal', title: 'Evidence', sub: ['16 campos, hash de contenido ev_', 'EvidenceLedger, snapshots, bundles'] },
  { hue: 'blue', title: 'contracts y errores', sub: ['esquemas Zod para cada tool', 'code, category, message, retryable'] },
  { hue: 'violet', title: 'GhidraProvider, GhidraClient', sub: ['digest de perfil, copia privada', 'JSON lines sobre bridge.sock'] },
];
const ghidra = [
  { hue: 'violet', title: 'ReaGhidraBridge.java', sub: ['un GhidraScript, el último -postScript', 'un Program, un cliente de socket'] },
  { hue: 'violet', title: 'import con analyzeHeadless', sub: ['loader elegido desde la cabecera', '-readOnly, auto-análisis por defecto'] },
  { hue: 'violet', title: 'FunctionManager, ReferenceManager', sub: ['BasicBlockModel, texto del Listing', '13 procedimientos, 39 strings aquí'] },
  { hue: 'violet', title: 'DecompInterface, decompile', sub: ['binario nativo para mac_arm_64', 'pseudocódigo y high p-code'] },
  { hue: 'violet', title: 'la base de datos Program', sub: ['direcciones, símbolos, referencias', 'se borra al cerrar: -deleteProject'] },
];

module.exports = figure('fig-1-1', {
  height: 492,
  title: 'Lo que rea estandariza y lo que deja a Ghidra',
  desc: 'Dos stacks bajo una banda de host común para macOS 26.2 arm64 con Node 22.22.0 y JDK 21.0.12.1. El stack izquierdo es rea 6.7.0: los adaptadores CLI y MCP con 153 comandos, 207 tools y 6 prompts sobre un BinarySession, la sesión con un objetivo y un proveedor ligado que el registry elige y nunca reemplaza, el registro Evidence con 16 campos y un hash de contenido ev_ guardado en el EvidenceLedger, los contracts de Zod y la proyección de errores con code, category, message y retryable, y el GhidraProvider y el GhidraClient que envían JSON lines por bridge.sock. El stack derecho es Ghidra 12.1.4: ReaGhidraBridge.java como el último post-script, el import con analyzeHeadless con el loader elegido desde la cabecera, el FunctionManager, el ReferenceManager y el BasicBlockModel que encontraron 13 procedimientos y 39 strings, el DecompInterface con el binario decompile nativo para mac_arm_64, y la base de datos Program que se borra al cerrar. La banda inferior es el artifact ledger-arm64-O1 y su copia privada target-01b5d08b08fb.bin.',
}, f => {
  f.rect(20, 28, 600, 30, { fill: color('paper'), stroke: color('ink-mute') });
  f.text(30, 47, 'host · macOS 26.2 arm64 · Node 22.22.0 · JDK 21.0.12.1 · GHIDRA_INSTALL_DIR set', { size: 11, hue: 'ink-soft' });
  f.rule(320, 66, 320, 414, { dash: 'dashed' });
  f.kicker(20, 80, 'rea 6.7.0 · lo que estandariza');
  f.kicker(336, 80, 'Ghidra 12.1.4 · lo que rea le deja');
  rea.forEach((item, index) => f.box({ x: 20, y: 90 + index * 66, w: 284, h: 56, titleSize: 12, ...item }));
  ghidra.forEach((item, index) => f.box({ x: 336, y: 90 + index * 66, w: 284, h: 56, titleSize: 12, ...item }));
  f.box({ x: 20, y: 424, w: 284, h: 56, hue: 'green', title: 'ledger-arm64-O1', sub: ['mach-o arm64, 33872 bytes', 'sha256 empieza en 01b5d08b'], titleSize: 12 });
  f.box({ x: 336, y: 424, w: 284, h: 56, hue: 'green', title: 'target-01b5d08b08fb.bin', sub: ['la copia privada que importa Ghidra', 'mismos bytes, se borra al cerrar'], titleSize: 12 });
});