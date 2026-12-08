'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-5-2', {
  height: 196,
  title: 'Un servidor, dos tasas de hit de cache',
  desc: 'Izquierda, el gauge cache_hit_rate, sobrescrito en cada intervalo de log, marca 0.942 para el último intervalo de prefill. Derecha, el contador device_hit en 182,079 tokens y el contador input en 104,057 tokens dan 182,079 dividido entre 286,136, que es 0.636 en todo el run.',
}, f => {
  f.kicker(20, 18, 'A · el gauge');
  f.kicker(340, 18, 'B · los contadores');
  f.rule(320, 8, 320, 188, { dash: 'dashed' });
  f.box({ x: 20, y: 32, w: 280, h: 52, hue: 'blue', title: 'sglang:cache_hit_rate', sub: ['gauge, sobrescrito cada intervalo de log'] });
  f.text(160, 128, '0.942', { size: 22, anchor: 'middle', hue: 'green', weight: 700 });
  f.text(160, 152, 'solo el último intervalo de prefill', { size: 11, serif: true, hue: 'ink-soft', anchor: 'middle' });
  f.box({ x: 340, y: 32, w: 130, h: 52, hue: 'green', title: 'device_hit', sub: ['182,079 tokens'] });
  f.box({ x: 490, y: 32, w: 130, h: 52, hue: 'plum', title: 'input', sub: ['104,057 tokens'] });
  f.rule(405, 84, 405, 110, { hue: 'ink' });
  f.rule(555, 84, 555, 110, { hue: 'ink' });
  f.box({ x: 340, y: 110, w: 280, h: 52, hue: 'grey', title: '182,079 / 286,136 = 0.636', sub: ['todo el prefill desde el arranque'] });
});
