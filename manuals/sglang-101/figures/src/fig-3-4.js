'use strict';

const { figure } = require('../../../_shared/figkit.js');

const WIDTH = 440;

module.exports = figure('fig-3-4', {
  height: 300,
  title: 'Los mismos tokens en tres órdenes',
  desc: 'Tres cintas de tokens para prompts de unos 3,000 tokens. El prompt estable reutiliza 2,998 tokens y calcula 1, con un tiempo mediano al primer token de 45 ms. Con un ID aleatorio al inicio, solo se reutilizan 5 tokens y se calculan unos 3,029, a 1,255 ms. Con el mismo ID al final, se reutilizan 2,985 tokens y se calculan unos 45, a 88 ms.',
}, f => {
  f.rect(20, 14, 14, 12, { hue: 'green' });
  f.text(40, 24, 'reutilizado de la radix cache', { size: 11.5 });
  f.rect(280, 14, 14, 12, { hue: 'plum' });
  f.text(300, 24, 'calculado en prefill', { size: 11.5 });
  const rows = [
    { name: 'system prompt estable', cached: 2998, total: 2999, ttft: '45 ms' },
    { name: 'ID aleatorio al inicio', cached: 5, total: 3034, ttft: '1,255 ms' },
    { name: 'ID aleatorio al final', cached: 2985, total: 3028, ttft: '88 ms' },
  ];
  rows.forEach((row, index) => {
    const y = 56 + index * 76;
    f.kicker(20, y, row.name);
    const cachedWidth = Math.max(3, (row.cached / row.total) * WIDTH);
    const newWidth = Math.max(3, WIDTH - cachedWidth);
    f.rect(20, y + 10, cachedWidth, 30, { hue: 'green' });
    f.rect(20 + cachedWidth, y + 10, newWidth, 30, { hue: 'plum' });
    f.text(474, y + 22, `${row.cached.toLocaleString('en-US')} cacheados`, { size: 11.5 });
    f.text(474, y + 38, `TTFT mediano ${row.ttft}`, { size: 11.5, serif: true, hue: 'ink-soft' });
  });
  f.text(20, 282, 'Cada token después de la primera diferencia es una nueva rama del árbol.', { size: 11.5, serif: true, hue: 'ink-soft' });
});