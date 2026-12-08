'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-3-1b', {
  height: 300,
  title: 'Las filas de petición apuntan a un slot pool',
  desc: 'Dos filas de ReqToTokenPool, la petición A y la petición B, listan índices de slot de KV. Ambas filas empiezan con los mismos slots 1 a 4 para el system prompt compartido, y luego apuntan a sus slots propios para sus preguntas. La franja del KV pool de abajo muestra los slots 1 a 4 guardados una vez y usados por ambas filas, y la free list reparte slots nuevos.',
}, f => {
  f.kicker(20, 20, 'filas de ReqToTokenPool');
  const rows = [
    { y: 34, name: 'petición A', cells: ['1', '2', '3', '4', '5', '6'] },
    { y: 80, name: 'petición B', cells: ['1', '2', '3', '4', '7', '8'] },
  ];
  for (const row of rows) {
    f.text(20, row.y + 22, row.name, { size: 12 });
    row.cells.forEach((cell, index) => {
      const shared = index < 4;
      f.box({ x: 120 + index * 52, y: row.y, w: 46, h: 34, hue: shared ? 'green' : 'blue', title: cell, titleSize: 12 });
    });
  }
  f.text(440, 56, 'guarda índices de slot', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(440, 102, 'posiciones 0 a 5', { size: 11, serif: true, hue: 'ink-soft' });
  f.kicker(20, 150, 'KV pool slots');
  const slots = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
  slots.forEach((slot, index) => {
    const x = 20 + index * 60;
    const shared = index >= 1 && index <= 4;
    const used = index >= 5 && index <= 8;
    const hue = index === 0 ? 'grey' : shared ? 'green' : used ? 'blue' : 'grey';
    f.box({ x, y: 160, w: 54, h: 40, hue, dash: index === 0 || index === 9 ? 'dashed' : undefined, title: slot, titleSize: 12 });
  });
  f.text(20, 222, 'slot 0: padding, nunca se reparte', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 242, 'slots 1 a 4: el system prompt compartido, guardado una vez y leído por ambas filas', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 262, 'slots 5 a 8: los tokens de pregunta propios de cada petición', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 282, 'slot 9: en la free list de TokenToKVPoolAllocator', { size: 11, serif: true, hue: 'ink-soft' });
});