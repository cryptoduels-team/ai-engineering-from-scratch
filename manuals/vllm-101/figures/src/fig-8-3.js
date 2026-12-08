'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-8-3', {
  height: 280,
  title: 'Un pool de bloques de 16 tokens sirve a toda petición',
  desc: 'La KV cache es un pool de bloques de 16 tokens. Cada petición tiene una block table que mapea sus posiciones de token a números de bloque en cualquier parte del pool. Los bloques llenos se listan en un hash map para hits de prefijo. Los bloques libres esperan en una cola, y el bloque cacheado menos usado recientemente se expulsa primero.',
}, f => {
  f.kicker(20, 18, 'block pool en la GPU');
  const used = { 2: 'blue', 3: 'blue', 7: 'blue', 5: 'violet', 6: 'violet', 10: 'violet', 11: 'green', 12: 'green' };
  for (let i = 0; i < 16; i += 1) {
    const x = 20 + (i % 8) * 76;
    const y = 30 + Math.floor(i / 8) * 46;
    const hue = used[i] || 'grey';
    f.box({ x, y, w: 68, h: 38, hue, dash: used[i] ? undefined : 'dashed', title: `#${i}`, titleSize: 11.5 });
  }
  f.kicker(20, 150, 'block tables');
  f.box({ x: 20, y: 160, w: 190, h: 44, hue: 'blue', title: 'petición A', sub: '#2, #3, #7' });
  f.box({ x: 226, y: 160, w: 190, h: 44, hue: 'violet', title: 'petición B', sub: '#5, #6, #10' });
  f.box({ x: 432, y: 160, w: 188, h: 44, hue: 'green', title: 'prefijo cacheado', sub: '#11, #12 por hash' });
  f.text(20, 236, 'Los bloques punteados están libres, en cola. Una petición toma un bloque al llenar 16 tokens.', { size: 11.5, serif: true, hue: 'ink-soft' });
  f.text(20, 258, 'Si la cola se vacía, se expulsa primero el bloque cacheado menos usado recientemente.', { size: 11.5, serif: true, hue: 'ink-soft' });
});