'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

const columns = [
  { title: 'ghidra', sub: ['30',
'operaciones', 'disponible'], hue: 'violet' },
  { title: 'hopper', sub: ['37',
'operaciones', 'no disponible'], hue: 'grey' },
  { title: 'ida', sub: ['13',
'operaciones', 'no disponible'], hue: 'grey' },
  { title: 'kuna', sub: ['13',
'operaciones', 'no disponible'], hue: 'grey' },
  { title: 'target-free', sub: ['19',
'operaciones', 'sin binding'], hue: 'blue' },
];
const rows = [
  ['launches_process', ['30 de 30', '37 de 37', '0', '13 de 13', '12 de 19']],
  ['may_write_filesystem', ['30 de 30', '6 de 37', '0', '13 de 13', '6 de 19']],
  ['may_show_ui', ['0', '37 de 37', '4 de 13', '0', '2 de 19']],
  ['may_access_network', ['0', '0', '13 de 13', '0', '2 de 19']],
  ['mutates_artifact', ['3 de 30', '6 de 37', '0', '0', '0']],
  ['changes_permissions', ['0', '0', '0', '0', '0']],
  ['requires_root', ['0', '0', '0', '0', '0']],
];
const colX = index => 164 + index * 96;

module.exports = figure('fig-2-4', {
  height: 330,
  title: 'Efectos declarados por proveedor en la captura',
  desc: 'Una tabla con cinco columnas: ghidra con 30 operaciones disponibles, hopper con 37 operaciones no disponibles, ida con 13 operaciones no disponibles, kuna con 13 operaciones no disponibles, y 19 operaciones target-free sin binding de proveedor, y siete filas, una por cada flag de efecto. launches_process es true en 30 de 30 operaciones de ghidra, 37 de 37 de hopper, ninguna de ida, 13 de 13 de kuna y 12 de 19 target-free. may_write_filesystem es true en 30 de 30, 6 de 37, 0, 13 de 13 y 6 de 19. may_show_ui es true en 0, 37 de 37, 4 de 13, 0 y 2 de 19. may_access_network es true en 0, 0, 13 de 13, 0 y 2 de 19. mutates_artifact es true en 3 de 30, 6 de 37, 0, 0 y 0. changes_permissions y requires_root son false en todas partes.',
}, f => {
  f.kicker(20, 18, 'flag de efecto');
  columns.forEach((column, index) => f.box({ x: colX(index), y: 28, w: 96, h: 62, titleSize: 12, pad: 8, ...column }));
  rows.forEach(([flag, values], row) => {
    const y = 96 + row * 32;
    f.rect(20, y, 140, 32, { fill: color('paper'), stroke: color('panel-edge') });
    f.text(26, y + 20, flag, { size: 11 });
    values.forEach((value, index) => {
      const zero = value === '0';
      f.rect(colX(index), y, 96, 32, { fill: zero ? color('paper') : color(`${columns[index].hue}-fill`), stroke: color('panel-edge') });
      f.text(colX(index) + 48, y + 20, value, { size: 12, anchor: 'middle', hue: zero ? 'ink-mute' : undefined });
    });
  });
});