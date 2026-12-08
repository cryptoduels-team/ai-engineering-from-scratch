'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

const rows = [
  ['evidence_id', 'ev_ + 64 dígitos hex', 'SHA-256 del contenido semántico'],
  ['subject', 'ledger-arm64-O1, arm64', 'mach-o, sha256 empieza en 01b5d08b'],
  ['provider', 'ghidra, Ghidra, 12.1.4', 'el motor que respondió'],
  ['analysis_profile', 'digest 3fc72c9b', '25 parámetros de contract, hasheado'],
  ['predicate_type', 'rea.analysis', 'la etiqueta por defecto'],
  ['operation', 'analyze_function', 'el nombre MCP detrás de rea function'],
  ['parameters', 'procedure _percent_change', 'parte de la identidad'],
  ['raw_result', 'value, limitations', 'el dossier nativo del proveedor'],
  ['normalized_result', 'el dossier', 'procedimiento, pseudocódigo, assembly'],
  ['confidence', 'observed', 'o derived, o inferred'],
  ['authority', 'el archivo en disco', 'una de cinco autoridades'],
  ['environment', 'null', 'no se ejecutó nada'],
  ['limitations', '10 strings', '4 de sesión, 5 del dossier, 1 de macOS'],
  ['relationship_coverage', 'complete', 'diagnóstico de referencias de llamada'],
  ['locations', '[]', 'ninguno para esta operación'],
  ['evidence_links', '[]', 'sin registros padre'],
];

module.exports = figure('fig-1-3', {
  height: 478,
  title: 'Los 16 campos de un registro Evidence',
  desc: 'El registro Evidence de analyze_function sobre _percent_change dibujado como una tabla con sus 16 campos, el valor que cada uno guarda en la captura y una nota a la derecha. evidence_id es ev_ más 64 dígitos hex, un SHA-256 del contenido semántico. subject es ledger-arm64-O1, mach-o, arm64 con el sha256 01b5d08b08fb y un local_path. provider es ghidra, Ghidra, 12.1.4. analysis_profile tiene 25 parámetros y el digest 3fc72c9b. predicate_type es rea.analysis. operation es analyze_function. parameters es el procedimiento _percent_change. raw_result guarda value y limitations. normalized_result es el dossier con procedimiento, pseudocódigo, assembly y bloques. confidence es observed, authority es el valor para una lectura estática del archivo en disco, environment es null, limitations tiene 10 strings, relationship_coverage es complete con un diagnóstico sobre referencias de llamada, y locations y evidence_links están vacíos.',
}, f => {
  f.kicker(20, 18, 'un registro Evidence');
  f.kicker(396, 18, 'qué guarda el campo');
  f.box({ x: 20, y: 26, w: 360, h: 28, hue: 'teal', title: 'Evidence ev_b492c85e de analyze_function', align: 'left', titleSize: 11, pad: 10 });
  rows.forEach(([field, value, note], index) => {
    const y = 54 + index * 26;
    f.rect(20, y, 360, 26, { fill: color('paper'), stroke: color('panel-edge') });
    f.text(30, y + 17, field, { size: 12, hue: 'ink-soft' });
    f.text(188, y + 17, value, { size: 12 });
    f.rule(380, y + 13, 390, y + 13, { hue: 'teal' });
    f.text(396, y + 17, note, { size: 11, serif: true, hue: 'ink-soft' });
  });
});