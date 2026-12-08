'use strict';

const { figure } = require('../../../_shared/figkit.js');

const rows = [
  { metric: 'duración del benchmark', on: 48.81, off: 129.68, unit: 's', max: 140 },
  { metric: 'tiempo mediano al primer token', on: 1358, off: 7222, unit: 'ms', max: 8000 },
  { metric: 'tokens de salida por segundo', on: 83.91, off: 31.59, unit: 'tok/s', max: 100 },
];

module.exports = figure('fig-3-3', {
  height: 300,
  title: 'Un benchmark, dos ajustes de cache',
  desc: 'Tres pares de barras para el benchmark de prefijo compartido en el Mac de la captura, radix cache encendida contra --disable-radix-cache. La duración es de 48.81 s contra 129.68 s, el tiempo mediano al primer token es de 1,358 ms contra 7,222 ms, y el throughput de salida es de 83.91 contra 31.59 tokens por segundo.',
}, f => {
  f.rect(20, 16, 14, 12, { hue: 'green' });
  f.text(40, 26, 'radix cache encendida', { size: 11.5 });
  f.rect(190, 16, 14, 12, { hue: 'rose', dash: 'dashed' });
  f.text(210, 26, '--disable-radix-cache', { size: 11.5 });
  rows.forEach((row, index) => {
    const y = 52 + index * 84;
    f.kicker(20, y, row.metric);
    const scale = 420 / row.max;
    const onWidth = row.on * scale;
    const offWidth = row.off * scale;
    f.rect(20, y + 8, onWidth, 22, { hue: 'green' });
    f.text(28 + onWidth, y + 24, `${row.on.toLocaleString('en-US')} ${row.unit}`, { size: 11.5 });
    f.rect(20, y + 36, offWidth, 22, { hue: 'rose', dash: 'dashed' });
    f.text(28 + offWidth, y + 52, `${row.off.toLocaleString('en-US')} ${row.unit}`, { size: 11.5 });
  });
  f.text(20, 292, '64 prompts · 4 grupos de 16 · system prompt compartido de 2,048 tokens · concurrencia máxima 8', { size: 11, serif: true, hue: 'ink-soft' });
});