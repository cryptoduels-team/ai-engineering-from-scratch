'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-3-3', {
  height: 456,
  title: 'La load image de ledger-arm64-O1',
  desc: 'Cuatro comandos LC_SEGMENT_64 dibujados como filas de dirección baja a alta. __PAGEZERO en 0x0 abarca 4 GiB sin bytes de archivo. __TEXT en 0x100000000 mapea los bytes de archivo 0 a 16384 y contiene __text, __stubs, __cstring, __const y __unwind_info, y LC_MAIN apunta a entryoff 1488 dentro de él. __DATA_CONST en 0x100004000 mapea los bytes 16384 a 32768 y contiene __got y __const. __LINKEDIT en 0x100008000 mapea los bytes 32768 a 33872 y contiene los chained fixups, el trie de exports, los function starts, las tablas de símbolos y strings, y la firma de código.',
}, f => {
  f.kicker(20, 18, 'dirección');
  f.kicker(140, 18, 'segmento y secciones');
  f.kicker(540, 18, 'offset');
  const rows = [
    { y: 30, h: 44, addr: '0x0', file: 'ninguno', hue: 'grey', dash: 'dashed', title: '__PAGEZERO · 4 GiB reservados', sub: ['vmsize 4294967296 · filesize 0 · prot 0'] },
    { y: 86, h: 138, addr: '0x100000000', file: '0 a 16384', hue: 'green', title: '__TEXT · r-x', sub: ['__text 0x100000500 · 576 B · file 1280', '__stubs 0x100000740 · 48 B · file 1856', '__cstring 0x100000770 · 95 B · file 1904', '__const 0x1000007d0 · 64 B · file 2000', '__unwind_info 0x100000810 · 96 B · file 2064', 'LC_MAIN entryoff 1488 · entry en 0x1000005d0'] },
    { y: 236, h: 76, addr: '0x100004000', file: '16384 a 32768', hue: 'green', title: '__DATA_CONST · rw-', sub: ['__got 0x100004000 · 48 B · file 16384', '__const 0x100004030 · 40 B · file 16432'] },
    { y: 324, h: 122, addr: '0x100008000', file: '32768 a 33872', hue: 'green', title: '__LINKEDIT · r-- · sin secciones', sub: ['chained fixups file 32768 · 176 B', 'trie de exports file 32944 · 104 B', 'function starts file 33048 · 8 B', 'symtab file 33056 · 13 símbolos · strtab file 33304', 'firma de código file 33456 · 416 B'] },
  ];
  for (const row of rows) {
    f.text(20, row.y + 16, row.addr, { size: 11 });
    f.box({ x: 140, y: row.y, w: 380, h: row.h, hue: row.hue, dash: row.dash, title: row.title, sub: row.sub, align: 'left' });
    f.text(540, row.y + 16, row.file, { size: 11, serif: true, hue: 'ink-soft' });
  }
});