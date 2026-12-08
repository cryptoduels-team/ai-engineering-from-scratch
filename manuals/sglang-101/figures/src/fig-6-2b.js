'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-6-2b', {
  height: 262,
  title: 'EP16 y EP32 a dos batch sizes',
  desc: 'Una comparación dos por dos del throughput de decode de DeepSeek-R1 en H20 de Ant Group. Con batch 8, EP16 dio 278 tokens por segundo y EP32 dio 293. Con batch 32, EP16 dio 675 y EP32 dio 585. Cerca de la mitad del tráfico MoE se quedó en NVLink con EP16 y cerca de un cuarto con EP32.',
}, f => {
  const cols = [
    { x: 180, title: '--ep-size 16', nv: 'cerca de 50 % en NVLink' },
    { x: 410, title: '--ep-size 32', nv: 'cerca de 25 % en NVLink' },
  ];
  const rows = [
    { y: 70, label: 'batch 8', values: ['278 tokens/s', '293 tokens/s'], win: 1 },
    { y: 138, label: 'batch 32', values: ['675 tokens/s', '585 tokens/s'], win: 0 },
  ];
  f.kicker(20, 22, 'DeepSeek-R1 decode en H20');
  for (const col of cols) f.box({ x: col.x, y: 32, w: 210, h: 30, hue: 'violet', title: col.title });
  for (const row of rows) {
    f.text(20, row.y + 34, row.label, { size: 12, weight: 700 });
    cols.forEach((col, index) => {
      const winner = index === row.win;
      f.box({ x: col.x, y: row.y, w: 210, h: 56, hue: winner ? 'plum' : 'grey', double: winner, title: row.values[index], sub: [winner ? 'más rápido en este batch' : 'más lento en este batch'] });
    });
  }
  f.text(20, 228, 'tráfico MoE', { size: 12, weight: 700 });
  for (const col of cols) f.text(col.x + 105, 228, col.nv, { size: 11, serif: true, hue: 'indigo', anchor: 'middle' });
  f.text(20, 252, 'Medido por Ant Group, blog de LMSYS, 2025-09-26.', { size: 11, serif: true, hue: 'ink-soft' });
});
