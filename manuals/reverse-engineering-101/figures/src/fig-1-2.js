'use strict';

const { figure } = require('../../../_shared/figkit.js');

const lanes = [
  { title: 'tú', sub: 'el lector', hue: 'grey' },
  { title: 'rea 6.7.0', sub: 'CLI one-shot', hue: 'blue' },
  { title: 'session', sub: 'BinarySession', hue: 'blue' },
  { title: 'client', sub: 'GhidraClient', hue: 'violet' },
  { title: 'JVM de Ghidra', sub: 'bridge.sock', hue: 'violet' },
  { title: 'artifact', sub: 'ledger-arm64-O1', hue: 'green' },
];
const cx = index => 60 + index * 104;

const rows = [
  [0, 1, 'call', 'rea function _percent_change', '--provider ghidra --format json', 125],
  [1, 2, 'call', 'runDirectAnalysis analyze_function', '{ procedure: _percent_change }'],
  [2, 5, 'call', 'parsea cabecera, SHA-256', 'magia mach-o, bloques de 64 KiB'],
  [2, 3, 'state', 'ghidra ligado, solicitud de selección', 'digest de perfil 3fc72c9b'],
  [3, 4, 'effect', 'java AnalyzeHeadless -import', '-readOnly -deleteProject, plazo de 330 s'],
  [3, 5, 'call', 'copia como target-01b5d08b08fb.bin', 'raíz privada de runtime rea-ghidra-*'],
  [4, 3, 'state', 'analysis_complete: true', 'handshake ping, run_id y token verificados'],
  [3, 4, 'call', 'analyze_function', 'una línea JSON en bridge.sock'],
  [4, 3, 'reply', 'ok: true, result', 'procedimiento, pseudocódigo, 6 instrucciones'],
  [3, 2, 'reply', 'Evidence ev_b492c85e', 'confianza observed, 10 limitaciones'],
  [3, 4, 'call', 'shutdown', 'proyecto eliminado, plazo de 10 s'],
  [1, 0, 'reply', 'JSON en stdout, exit 0', 'de 7 a 9 s en el Mac de la captura', 125],
];

module.exports = figure('fig-1-2', {
  height: 604,
  title: 'Una ejecución de rea function, paso a paso',
  desc: 'Seis líneas de vida: tú, la CLI one-shot rea 6.7.0, la BinarySession, el GhidraClient, la JVM headless de Ghidra detrás de bridge.sock y el artifact ledger-arm64-O1. Doce filas numeradas: rea function _percent_change con --provider ghidra --format json, runDirectAnalysis para analyze_function con el procedimiento _percent_change, la sesión parsea la cabecera Mach-O y hashea el archivo en bloques de 64 KiB, ghidra queda ligado con selection source request y el digest de perfil 3fc72c9b4b78498f, el client lanza java AnalyzeHeadless con -import, -readOnly y -deleteProject bajo un plazo de 330 segundos, el archivo se copia como target-01b5d08b08fb.bin a una raíz privada de runtime, el handshake ping devuelve analysis_complete true tras verificar el run_id y el token, una línea JSON pide analyze_function, la respuesta trae ok true con el procedimiento, el pseudocódigo y 6 instrucciones, el client devuelve el Evidence ev_b492c85e con confianza observed y 10 limitaciones, shutdown elimina el proyecto en 10 segundos, y el JSON llega a stdout con exit 0 tras 7 a 9 segundos.',
}, f => {
  lanes.forEach((lane, index) => {
    f.box({ x: cx(index), y: 8, w: 100, h: 40, hue: lane.hue, title: lane.title, sub: lane.sub, titleSize: 11, anchor: 'middle', pad: 3 });
    f.lifeline(cx(index), 48, 596);
  });
  rows.forEach(([from, to, style, label, note, labelX], index) => {
    const y = 84 + index * 44;
    f.beat(index + 1);
    f.step(16, y, index + 1);
    const x1 = cx(from);
    const x2 = cx(to);
    f.arrow([x1, y], [x2 + (x2 > x1 ? -1 : 1), y], { style, label, note, labelX });
  });
});