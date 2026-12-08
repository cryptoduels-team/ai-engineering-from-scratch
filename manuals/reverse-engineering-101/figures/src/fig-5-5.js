'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-5-5', {
  height: 296,
  title: 'Un bundle de la sesión MCP a cuatro lectores',
  desc: 'Izquierda: la sesión MCP sobre ledger-arm64-O1 guarda ocho registros y ningún unknown, y export_evidence_bundle los escribe. Centro: bundle-O1.json, 178,853 bytes tal como se escribió, 178,398 bytes en la copia del kit enmascarada, siete arreglos de JSON canónico. Derecha: cuatro lectores. rea inspect-evidence-bundle imprime ocho filas y cero revisiones de unknown. rea evidence-export escribe canonical-O1.json con 178,397 bytes y el mismo JSON. rea evidence-import lo valida y reporta imported 8 y total 8. import_evidence_bundle en la sesión MCP O2 reporta imported 6 y total 15, porque dos de los ocho registros ya estaban en ese ledger.',
}, f => {
  f.kicker(20, 18, 'el ledger');
  f.kicker(260, 18, 'el archivo');
  f.kicker(440, 18, 'los lectores');
  const session = f.box({ x: 20, y: 62, w: 180, h: 72, hue: 'indigo', title: 'MCP session, O1', sub: ['8 records, 0 unknowns', 'ledger de una conexión'] });
  const bundle = f.box({ x: 260, y: 62, w: 160, h: 72, hue: 'teal', title: 'bundle-O1.json', sub: ['178,853 bytes escritos', 'kit: 178,398 bytes', '7 arrays, canónico'] });
  f.arrow(session.right(), [bundle.x - 1, session.cy], { style: 'write', label: 'exporta' });
  const readers = [
    { y: 28, hue: 'blue', title: 'inspect-evidence-bundle', sub: '8 filas, 0 unknowns' },
    { y: 88, hue: 'blue', title: 'evidence-export', sub: ['178,397 bytes, mismo JSON', 'sha256 47160c2d'] },
    { y: 148, hue: 'blue', title: 'evidence-import', sub: 'imported 8, total 8' },
    { y: 208, hue: 'indigo', title: 'import_evidence_bundle', sub: ['en la sesión O2', 'imported 6, total 15'] },
  ];
  readers.forEach(reader => f.box({ x: 440, y: reader.y, w: 180, h: reader.sub.length === 2 ? 52 : 44, hue: reader.hue, title: reader.title, titleSize: 11, sub: reader.sub }));
  f.path('M420 98 H430 V50 H439', { style: 'call' });
  f.path('M420 98 H430 V114 H439', { style: 'call' });
  f.path('M420 98 H430 V170 H439', { style: 'call' });
  f.path('M420 98 H430 V234 H439', { style: 'call' });
  f.text(20, 170, 'El servidor escribió 178,853 bytes. El kit enmascaró la ruta y', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 185, 'añadió un newline, así su copia tiene 178,398 bytes. Sin', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 200, 'el newline tiene el digest de canonical-O1.json.', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(440, 284, '2 de 8 ya estaban en el ledger', { size: 11, serif: true, hue: 'ink-soft' });
});