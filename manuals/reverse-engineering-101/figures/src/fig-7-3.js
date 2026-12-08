'use strict';

const { figure } = require('../../../_shared/figkit.js');

const rows = [
  { y: 30, check: 'tamaño', hue: 'grey', fails: [['percent_change_wide', '16 vs 26 bytes', 210, 30], ['percent_change_div_first', '16 vs 18 bytes', 420, 30], ['grade_thresholds', '46 vs 39 bytes, 0 relocations', 210, 72]] },
  { y: 110, check: 'bytes enmascarados', hue: 'grey', fails: [] },
  { y: 180, check: 'regs. de reubicación', hue: 'grey', fails: [] },
  { y: 250, check: 'constantes referidas', hue: 'grey', fails: [['grade_case10_wrong', '1, 2, 3, 4, 4 vs 1, 2, 3, 4, 3', 210, 250]] },
];
const passed = [
  ['percent_change_mul_first', '16 bytes, sin reubicación', 210, 320],
  ['percent_change_split', '16 bytes, sin reubicación', 420, 320],
  ['grade_switch', '46 bytes, tabla 1, 2, 3, 4, 4', 210, 362],
  ['grade_table', '46 bytes, tabla 1, 2, 3, 4, 4', 420, 362],
];

module.exports = figure('fig-7-3', {
  height: 412,
  title: 'Dónde se detiene cada uno de los ocho candidatos',
  desc: 'Cuatro comprobaciones que corren de arriba abajo a la izquierda: tamaño, bytes enmascarados, registros de reubicación y constantes referenciadas, y luego una caja pass. A la derecha de la comprobación de tamaño se detienen tres candidatos: percent_change_wide con 16 contra 26 bytes, percent_change_div_first con 16 contra 18 bytes y grade_thresholds con 46 contra 39 bytes y 1 contra 0 reubicaciones. Ningún candidato se detiene en bytes enmascarados ni en registros de reubicación. En constantes referenciadas se detiene grade_case10_wrong con las tablas 1, 2, 3, 4, 4 contra 1, 2, 3, 4, 3. Cuatro candidatos pasan: percent_change_mul_first y percent_change_split con 16 bytes y sin reubicación, y grade_switch y grade_table con 46 bytes y la tabla 1, 2, 3, 4, 4.',
}, f => {
  rows.forEach((row, index) => {
    f.box({ x: 20, y: row.y, w: 170, h: 40, hue: row.hue, title: row.check, titleSize: 12 });
    const next = index + 1 < rows.length ? rows[index + 1].y : 320;
    f.arrow([105, row.y + 40], [105, next - 1], { style: 'call', label: 'igual', labelSize: 11 });
    if (row.fails.length === 0) {
      f.box({ x: 210, y: row.y + 2, w: 200, h: 36, hue: 'grey', dash: 'dashed', title: 'nadie se detiene aquí', titleSize: 11 });
    }
    for (const [title, sub, x, y] of row.fails) {
      f.box({ x, y, w: 200, h: 36, hue: 'rose', dash: 'dashed', title, sub, titleSize: 11, pad: 8 });
    }
    f.arrow([190, row.y + 20], [209, row.y + 20], { style: row.fails.length ? 'fail' : 'reply' });
  });
  f.box({ x: 20, y: 320, w: 170, h: 40, hue: 'teal', title: 'pasa', titleSize: 12 });
  f.arrow([190, 340], [209, 340], { style: 'reply' });
  for (const [title, sub, x, y] of passed) {
    f.box({ x, y, w: 200, h: 36, hue: 'teal', title, sub, titleSize: 11, pad: 8 });
  }
});