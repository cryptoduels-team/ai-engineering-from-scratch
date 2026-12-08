'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-3-1', {
  height: 250,
  title: 'Lo que cuesta un token en Qwen3-0.6B',
  desc: 'Cinco factores de la config de Qwen3-0.6B se multiplican hasta 114,688 bytes por token: 2 para key y value, 28 capas, 8 KV heads, una dimensión de head de 128 y 2 bytes para bfloat16. El log de arranque imprime el mismo número como bytes_per_slot, y 181,574 slots de ese tamaño forman un pool de 20.82 GB, que son 19.39 GiB.',
}, f => {
  f.kicker(20, 20, 'un token, cinco factores');
  const factors = [
    ['2', 'K y V'],
    ['28', 'capas'],
    ['8', 'KV heads'],
    ['128', 'head dim'],
    ['2 B', 'bfloat16'],
  ];
  factors.forEach(([value, label], index) => {
    const x = 20 + index * 94;
    f.box({ x, y: 34, w: 80, h: 56, hue: index === 4 ? 'violet' : 'green', title: value, sub: [label], titleSize: 16 });
    if (index < factors.length - 1) f.text(x + 87, 68, '×', { size: 14, anchor: 'middle', hue: 'ink-soft' });
  });
  f.text(484, 68, '=', { size: 16, anchor: 'middle', hue: 'ink-soft' });
  f.box({ x: 500, y: 34, w: 120, h: 56, hue: 'green', title: '114,688 B', sub: ['112 KiB'], titleSize: 13 });
  f.kicker(20, 124, 'el mismo número en el log de arranque');
  f.box({ x: 20, y: 134, w: 600, h: 44, hue: 'blue', title: 'Auto-sized attention KV pool', sub: ['kv_budget=19.39 GB · bytes_per_slot=114688 · pool_size=181574'], align: 'left' });
  f.kicker(20, 206, 'pool size');
  f.text(20, 228, '181,574 slots × 114,688 bytes = 20.82 GB, o 19.39 GiB, de KV', { size: 12, serif: true });
});