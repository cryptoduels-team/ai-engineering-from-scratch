'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

function block(f, x, y, w, hue, head, lines) {
  const h = 26 + lines.length * 15 + 6;
  f.rect(x, y, w, h, { fill: color(`${hue}-fill`), stroke: color(`${hue}-ink`) });
  f.text(x + 10, y + 18, head, { size: 12, weight: 700, hue });
  lines.forEach((line, index) => f.text(x + 10, y + 36 + index * 15, line, { size: 11 }));
  return { x, y, w, h, cx: x + w / 2, bottom: y + h };
}

module.exports = figure('fig-5-4', {
  height: 404,
  title: 'Una llamada analyze_function a través del caché de snapshots',
  desc: 'Fila superior: la llamada analyze_function con el procedimiento _percent_change pasa la prueba de cacheable, porque Ghidra marca la operación con cachePolicy snapshot y mutatesArtifact false, y se convierte en un query id. Centro: el query id es el SHA-256 de un JSON canónico que guarda el digest del objetivo 01b5d08b08fb con kind executable, formato mach-o y arquitectura arm64, el binding del proveedor ghidra 12.1.4 con profile digest 3fc72c9b4b7, la operación y los parámetros. Abajo a la izquierda: en un hit la entrada se reproduce con la limitación de que la llamada no volvió a ejecutar el proveedor. Abajo a la derecha: en un miss responde el bridge de Ghidra, se registra el Evidence ev_b492c85e y se guarda una entrada bajo el id. Fila final: una llamada mutante como annotate_native_function invalida el caché antes de que rea la despache a Ghidra, incluso si su respuesta luego falla, y las exportaciones de snapshot posteriores se rechazan.',
}, f => {
  const call = f.box({ x: 20, y: 28, w: 220, h: 52, hue: 'blue', title: 'analyze_function', sub: '{"procedure": "_percent_change"}' });
  const gate = f.box({ x: 270, y: 28, w: 160, h: 52, hue: 'grey', title: '¿cacheable?', sub: ['cachePolicy snapshot', 'mutatesArtifact false'] });
  const key = f.box({ x: 460, y: 28, w: 160, h: 52, hue: 'teal', title: 'query id', sub: ['query_ y un SHA-256'] });
  f.arrow(call.right(), [gate.x - 1, call.cy], { style: 'call' });
  f.arrow(gate.right(), [key.x - 1, gate.cy], { style: 'call', label: 'sí' });
  const contents = block(f, 20, 104, 600, 'teal', 'query_ = SHA-256 del JSON canónico', [
    'target: sha256 01b5d08b, executable, mach-o, arm64',
    'binding: provider ghidra 12.1.4, analysis_profile digest 3fc72c9b',
    'operation: analyze_function',
    'parameters: {"procedure": "_percent_change"}',
  ]);
  f.arrow([key.cx, 80], [key.cx, contents.y - 1], { style: 'call' });
  const hit = f.box({ x: 20, y: 236, w: 290, h: 74, hue: 'teal', title: 'entrada encontrada: se reproduce', sub: ['limitation added: Loaded from a local', 'REA analysis snapshot; this call did', 'not re-run the provider.'] });
  const miss = f.box({ x: 330, y: 236, w: 290, h: 74, hue: 'violet', title: 'sin entrada: bridge de Ghidra', sub: ['5 a 7 s en la primera llamada por objetivo,', 'luego se registra el Evidence ev_b492c85e', 'y se guarda una entrada bajo el id'] });
  f.arrow([165, contents.bottom], [165, hit.y - 1], { style: 'reply', label: 'hit' });
  f.arrow([475, contents.bottom], [475, miss.y - 1], { style: 'call', label: 'miss' });
  const mutate = f.box({ x: 20, y: 334, w: 290, h: 56, hue: 'amber', title: 'annotate_native_function', sub: ['una llamada mutante, antes de que rea', 'la despache a Ghidra'] });
  const off = f.box({ x: 330, y: 334, w: 290, h: 56, hue: 'rose', title: 'invalidateSnapshot', sub: ['entradas fuera aun si la llamada falla,', 'los lookups fallan, exports rechazados'] });
  f.arrow(mutate.right(), [off.x - 1, mutate.cy], { style: 'state' });
});