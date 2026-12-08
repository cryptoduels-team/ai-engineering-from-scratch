'use strict';

const { figure } = require('../../../_shared/figkit.js');

const legOne = [
  { hue: 'green', title: 'ledger.c', sub: 'el original, compilado nativo en -O1' },
  { hue: 'grey', title: 'percent_change_wide.c', sub: 'candidato, renombrado cand_percent_change' },
  { hue: 'grey', title: 'differential', sub: 'driver.c enlaza ambos en un programa' },
  { hue: 'grey', title: 'input grid', sub: '92 celdas en 9 clases de riesgo' },
];
const legTwo = [
  { hue: 'green', title: 'ledger-x86_64-O1.o', sub: 'grade: 46 bytes, un R_X86_64_PC32' },
  { hue: 'grey', title: 'grade_switch.c', sub: 'clang -target x86_64-unknown-linux-gnu -O1' },
  { hue: 'grey', title: 'mask_relocations', sub: 'cero 4 bytes en el offset 38, ambos lados' },
  { hue: 'grey', title: 'relocation records', sub: '.rodata+0x10 y .rodata-0x4, misma forma' },
];

module.exports = figure('fig-7-2', {
  height: 324,
  title: 'Las dos patas de una prueba',
  desc: 'Dos columnas de cajas leídas de arriba abajo. Pata uno, ejecutar y comparar: ledger.c es el original compilado nativo en -O1, percent_change_wide.c es el candidato renombrado cand_percent_change, driver.c enlaza ambos en un programa llamado differential, la input grid tiene 92 celdas en 9 clases de riesgo, y los resultados son 28 discrepancias para el par plausible y 0 para el par igual. Pata dos, recompilar y comparar: grade en ledger-x86_64-O1.o ocupa 46 bytes con una reubicación R_X86_64_PC32, grade_switch.c se compila con clang para x86_64-unknown-linux-gnu en -O1, mask_relocations pone cero en 4 bytes del offset 38 en ambos lados, los registros de reubicación .rodata+0x10 y .rodata-0x4 tienen la misma forma, read_table da 1, 2, 3, 4, 4 en ambos lados, y grade_case10_wrong da 1, 2, 3, 4, 3.',
}, f => {
  f.kicker(20, 18, 'pata uno: ejecutar y comparar');
  f.kicker(340, 18, 'pata dos: recompilar y comparar');
  [[legOne, 20], [legTwo, 340]].forEach(([column, x]) => {
    const cx = x + 140;
    column.forEach((item, index) => {
      const y = 30 + index * 60;
      f.box({ x, y, w: 280, h: 40, hue: item.hue, title: item.title, sub: item.sub, titleSize: 12 });
      if (index < column.length - 1) f.arrow([cx, y + 40], [cx, y + 59], { style: 'call' });
    });
  });
  f.arrow([160, 250], [87, 269], { style: 'fail' });
  f.arrow([160, 250], [232, 269], { style: 'call' });
  f.box({ x: 20, y: 270, w: 135, h: 40, hue: 'rose', dash: 'dashed', title: 'par plausible', sub: '28 discrepancias', titleSize: 12 });
  f.box({ x: 165, y: 270, w: 135, h: 40, hue: 'teal', title: 'par igual', sub: '0 discrepancias', titleSize: 12 });
  f.arrow([480, 250], [403, 269], { style: 'call' });
  f.arrow([480, 250], [545, 269], { style: 'fail' });
  f.box({ x: 340, y: 270, w: 126, h: 40, hue: 'teal', title: 'read_table', sub: '1, 2, 3, 4, 4', titleSize: 12 });
  f.box({ x: 470, y: 270, w: 150, h: 40, hue: 'rose', dash: 'dashed', title: 'grade_case10_wrong', sub: '1, 2, 3, 4, 3', titleSize: 11 });
});