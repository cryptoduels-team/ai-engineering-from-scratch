'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

const rows = [
  ['load commands de cabecera', '0x100000404, 0x100000490', '2', '/usr/lib/dyld', false],
  ['__TEXT,__cstring', '0x100000770 to 0x1000007cf', '10', 'score %d grade %s', true],
  ['imports de chained fixups', '0x100008069 to 0x1000080a7', '6', '___stack_chk_fail', false],
  ['aristas del trie de exports', '0x1000080b2 to 0x100008111', '7', '_label', false],
  ['tabla de strings LC_SYMTAB', '0x10000821a to 0x1000082a5', '13', '_grade_label', false],
  ['firma de código', '0x10000831c', '1', 'ledger-arm64-O1', false],
];

module.exports = figure('fig-4-7', {
  height: 276,
  title: 'Las 39 strings de ledger-arm64-O1 por load command',
  desc: 'Seis filas ordenadas por dirección. Dos strings de load commands en la cabecera, las rutas de dyld y libSystem. Diez strings en __TEXT,__cstring desde 0x100000770, las etiquetas, los format strings y un pad vacío. Seis nombres de import en los chained fixups desde 0x100008069. Siete etiquetas de arista del trie de exports desde 0x1000080b2. Trece nombres en la tabla de strings de LC_SYMTAB desde 0x10000821a. Un identificador de firma de código, ledger-arm64-O1, en 0x10000831c. El total es 39, el string_count del overview.',
}, f => {
  f.kicker(20, 18, 'dónde');
  f.kicker(250, 18, 'direcciones');
  f.kicker(450, 18, 'conteo');
  f.kicker(500, 18, 'ejemplo');
  rows.forEach(([where, addresses, count, example, program], index) => {
    const y = 28 + index * 34;
    f.rect(20, y, 600, 34, { fill: program ? color('green-fill') : color('paper'), stroke: color('green-ink') });
    f.text(28, y + 21, where, { size: 11, weight: 700 });
    f.text(250, y + 21, addresses, { size: 11 });
    f.text(450, y + 21, count, { size: 11 });
    f.text(500, y + 21, example, { size: 11, serif: true, hue: 'ink-soft' });
  });
  f.text(20, 262, 'string_count 39 · encoding US-ASCII en cada item · 10 strings de programa, 29 nombres y rutas', { size: 11, serif: true, hue: 'ink-soft' });
});