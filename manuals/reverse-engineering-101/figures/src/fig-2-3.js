'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

const block = [
  ['provider.id', 'ghidra', 'el motor del bloque'],
  ['shared_limitations', '4 strings', 'aplican a cada grupo'],
];
const rows = [
  ['operations', '1 nombre', 'analyze_function'],
  ['effects', 'launches_process,', 'las 2 flags que son true'],
  ['', 'may_write_filesystem', 'las otras 5 flags son false'],
  ['limitations', '5 strings', 'siguen a las 4 strings compartidas'],
  ['available', 'true', 'false trae reason y code'],
  ['reason', 'null', 'texto cuando available es false'],
  ['availability_code', 'null', 'un código cuando available es false'],
];

module.exports = figure('fig-2-3', {
  height: 356,
  title: 'Un grupo de capacidades: analyze_function bajo ghidra',
  desc: 'El grupo de capacidades para analyze_function en el candidato ghidra de rea capabilities, dibujado como dos tablas. La primera tabla es el bloque del proveedor: provider.id es ghidra, y shared_limitations guarda 4 strings que aplican a cada grupo del bloque. La segunda tabla es el grupo: operations guarda el único nombre analyze_function, effects nombra las 2 flags en true launches_process y may_write_filesystem, así que las otras 5 flags son false, limitations guarda 5 strings que siguen a las 4 strings compartidas, available es true, y reason y availability_code son null.',
}, f => {
  f.kicker(20, 18, 'el bloque del proveedor');
  f.kicker(396, 18, 'qué significa el valor');
  f.box({ x: 20, y: 26, w: 360, h: 28, hue: 'violet', title: 'analysis_provider_candidates[0].capabilities[0]', align: 'left', titleSize: 11, pad: 10 });
  const line = (field, value, note, y) => {
    f.rect(20, y, 360, 26, { fill: color('paper'), stroke: color('panel-edge') });
    if (field) f.text(30, y + 17, field, { size: 12, hue: 'ink-soft' });
    f.text(200, y + 17, value, { size: 12 });
    f.rule(380, y + 13, 390, y + 13, { hue: 'violet' });
    f.text(396, y + 17, note, { size: 11, serif: true, hue: 'ink-soft' });
  };
  block.forEach(([field, value, note], index) => line(field, value, note, 54 + index * 26));
  f.kicker(20, 132, 'un grupo del bloque');
  f.box({ x: 20, y: 140, w: 360, h: 28, hue: 'violet', title: 'groups[2]', align: 'left', titleSize: 11, pad: 10 });
  rows.forEach(([field, value, note], index) => line(field, value, note, 168 + index * 26));
});