'use strict';

const { figure } = require('../../../_shared/figkit.js');

const left = [
  '5d: subl $0x4, %eax',
  '60: ja 0x9a',
  '66: leaq (%rip), %rcx',
  '    R_X86_64_PC32 .rodata-0x4',
  '6d: movslq (%rcx,%rax,4), %rax',
  '71: addq %rcx, %rax',
  '74: jmpq *%rax',
];
const right = [
  '0x534: cmp w8, #0x4',
  '0x538: b.hi 0x10000054c',
  '0x53c: adrp x9, 0x100000000',
  '0x540: add x9, x9, #0x7d0',
  '0x544: ldr w0, [x9, w8, UXTW #0x2]',
  '0x548: ret',
  '0x54c: mov w0, #0x0',
];

module.exports = figure('fig-4-5', {
  height: 322,
  title: 'Una jump table en -O0 y una tabla de valores en -O1',
  desc: 'Dos columnas. A la izquierda, grade en el fixture de la lección 33 ledger-x86_64-O0.o: una comprobación de límites, un leaq con una reubicación contra .rodata, una carga escalada, un add y un jmpq por rax; la tabla en .rela.rodata guarda cinco reubicaciones cuyos destinos son 0x91, 0x88, 0x7f, 0x76 y 0x76, así que el grafo tiene 8 bloques y 11 aristas. A la derecha, _grade en la captura arm64 -O1: una comparación y un b.hi, un adrp y un add que forman 0x1000007d0, y un solo ldr que regresa uno de los cinco valores 1, 2, 3, 4, 4; el dossier tiene 3 bloques, 2 aristas y una lista jump_tables vacía.',
}, f => {
  f.kicker(20, 18, 'A · grade en -O0, objeto x86-64');
  f.kicker(336, 18, 'B · _grade en -O1, ejecutable arm64');
  f.rule(320, 8, 320, 314, { dash: 'dashed' });
  f.box({ x: 20, y: 28, w: 284, h: 40, hue: 'green', title: 'fixture lección 33 ledger-x86_64-O0.o', titleSize: 11.5, weight: 400 });
  f.box({ x: 336, y: 28, w: 284, h: 40, hue: 'green', title: 'captura 06-function-grade.json', titleSize: 11.5, weight: 400 });
  left.forEach((line, index) => f.text(20, 90 + index * 14, line, { size: 11 }));
  right.forEach((line, index) => f.text(336, 90 + index * 14, line, { size: 11 }));
  f.box({ x: 20, y: 200, w: 284, h: 50, hue: 'green', title: '.rela.rodata: cinco reubicaciones', sub: 'destinos 0x91 0x88 0x7f 0x76 0x76' });
  f.box({ x: 336, y: 200, w: 284, h: 50, hue: 'green', title: '__const en 0x1000007d0', sub: 'valores u32 1 2 3 4 4 · file offset 2000' });
  f.box({ x: 20, y: 262, w: 284, h: 50, hue: 'violet', title: 'jmpq *%rax alcanza 5 bloques', sub: '8 bloques y 11 aristas con la tabla' });
  f.box({ x: 336, y: 262, w: 284, h: 50, hue: 'violet', title: 'ldr regresa un valor', sub: '3 bloques · 2 aristas · jump_tables []' });
});