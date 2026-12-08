'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

const rows = [
  ['evidence_id', 'ev_b492c85eb9570bd5f8e8', 'SHA-256 de las filas sólidas', true],
  ['subject.name', 'ledger-arm64-O1', 'solo display, sin hashear', false],
  ['subject.digest.sha256', '01b5d08b08fb94678be5', 'identidad de los bytes analizados', true],
  ['subject.format', 'mach-o', null, true],
  ['subject.architecture', 'arm64', null, true],
  ['subject.local_path', '$CAPTURE/fixtures/ledger-arm64-O1', 'solo display, sin hashear', false],
  ['provider', 'ghidra, Ghidra, 12.1.4', 'el motor, con su versión', true],
  ['analysis_profile', 'digest 3fc72c9b4b78498fb9', 'la configuración de Ghidra fijada', true],
  ['predicate_type', 'rea.analysis', null, true],
  ['operation', 'analyze_function', null, true],
  ['parameters', '{"procedure": "_percent_change"}', 'la entrada del caller, completa', true],
  ['raw_result', 'objeto: el reporte de Ghidra', 'forma del proveedor, o null', true],
  ['normalized_result', 'objeto: el dossier, 16 claves', 'lo que lee el agent', true],
  ['confidence', 'observed', 'observed, derived o inferred', true],
  ['authority', 'los bytes del artifact', 'uno de cinco tipos de fuente', true],
  ['environment', 'null', null, true],
  ['limitations', '10 strings', 'con el claim, completas', true],
  ['relationship_coverage', 'complete', 'en el hash también cuando null', true],
  ['locations', '[]', null, true],
  ['evidence_links', '[]', 'ids ev_ de los que deriva', true],
];

module.exports = figure('fig-5-1', {
  height: 534,
  title: 'Los dieciséis campos de un registro Evidence',
  desc: 'Una tabla del registro Evidence ev_b492c85eb9570bd5f8e8 para analyze_function sobre _percent_change en ledger-arm64-O1, una fila por campo con su valor capturado: el digest del subject, el formato y la arquitectura, el proveedor Ghidra 12.1.4, el digest del perfil de análisis, el tipo de predicate, la operación, los parámetros, los resultados raw y normalized, la confianza observed, los bytes del artifact como autoridad, un environment null, diez limitations, una cobertura de relaciones complete, y locations y links vacíos. Dos filas se dibujan discontinuas, subject.name y subject.local_path, porque el id del evidence hashea todas las demás filas y no estas dos.',
}, f => {
  f.kicker(20, 18, 'ev_b492c85eb957, analyze_function _percent_change');
  f.kicker(440, 18, 'Notas de campos');
  f.box({ x: 20, y: 26, w: 400, h: 26, hue: 'teal', title: 'Registro Evidence, 16 campos, schema estricto', align: 'left', titleSize: 11.5, pad: 10 });
  rows.forEach(([field, value, note, hashed], index) => {
    const y = 52 + index * 22;
    f.rect(20, y, 400, 22, { fill: color('paper'), stroke: hashed ? color('panel-edge') : color('ink-mute'), dash: hashed ? undefined : 'dashed' });
    f.text(30, y + 15, field, { size: 11, hue: 'ink-soft' });
    f.text(180, y + 15, value, { size: 11 });
    if (note) {
      f.rule(420, y + 11, 434, y + 11, { hue: hashed ? 'teal' : 'ink-mute', dash: hashed ? undefined : 'dashed' });
      f.text(440, y + 15, note, { size: 11, serif: true, hue: 'ink-soft' });
    }
  });
  f.text(20, 516, 'Sólidas entran al hash del id; discontinuas son display; digests con sus dígitos hex.', { size: 11, serif: true, hue: 'ink-soft' });
});