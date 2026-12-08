'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-2-1b', {
  height: 236,
  title: 'El pool en tokens decide cuántos usuarios caben',
  desc: 'En la L4 el pool tenía 24,096 tokens. La línea de arranque reporta 2.94 usuarios porque asume que cada usuario llena el contexto completo de 8,192 tokens. Con 512 tokens de prompt y 128 de salida, cada usuario sostiene 640 tokens, así que caben 37 usuarios.',
}, f => {
  f.kicker(20, 18, 'pool de KV en la L4, Qwen3-8B');
  f.rect(20, 28, 600, 34, { hue: 'green' });
  f.text(320, 50, '24,096 tokens, 3.31 GiB a 144 KiB cada uno', { size: 12, weight: 700, anchor: 'middle', hue: 'green' });
  f.kicker(20, 92, 'si cada usuario llena 8,192 tokens');
  const full = 600 * 8192 / 24096;
  for (let i = 0; i < 2; i += 1) f.rect(20 + i * full, 100, full - 3, 30, { hue: 'blue' });
  f.rect(20 + 2 * full, 100, 600 - 2 * full, 30, { hue: 'grey', dash: 'dashed' });
  f.text(20, 148, 'Concurrencia máxima 2.94x, el número que imprime la línea de arranque', { size: 11.5, serif: true, hue: 'ink-soft' });
  f.kicker(20, 176, 'si cada usuario sostiene 640 tokens');
  const small = 600 * 640 / 24096;
  for (let i = 0; i < 37; i += 1) f.rect(20 + i * small, 184, small - 2, 22, { hue: 'blue' });
  f.text(20, 226, 'caben 37 usuarios, cada uno con 512 tokens de prompt y 128 de salida', { size: 11.5, serif: true, hue: 'ink-soft' });
});