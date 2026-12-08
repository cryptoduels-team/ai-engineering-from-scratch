'use strict';

const { figure } = require('../../../_shared/figkit.js');

const X0 = 200;
const STEP = 54;
const SIDE = 44;

function gpus(f, y) {
  for (let i = 0; i < 8; i += 1) {
    f.box({ x: X0 + i * STEP, y, w: SIDE, h: 26, hue: 'grey', title: `g${i}`, titleSize: 12 });
  }
}

module.exports = figure('fig-6-1', {
  height: 318,
  title: 'Un grupo TP de ocho GPUs, partido de tres formas',
  desc: 'Ocho GPUs g0 a g7 dibujadas en tres filas. Con tp-size 8 cada capa se parte entre las ocho. Con attn-dp-size 4 las capas de attention corren en cuatro grupos de dos GPUs, g0 y g1, g2 y g3, g4 y g5, g6 y g7, cada una con su propio scheduler y su KV cache. Con ep-size 8 las capas de experts usan las mismas ocho GPUs como un solo grupo.',
}, f => {
  f.kicker(20, 18, 'flag y capa');
  f.kicker(X0 - 4, 18, 'las mismas ocho GPUs');

  f.text(20, 52, '--tp-size 8', { size: 12, weight: 700 });
  f.text(20, 70, 'capas dense y FFN', { size: 11, serif: true, hue: 'ink-soft' });
  f.rect(X0 - 6, 30, 8 * STEP + 6, 80, { hue: 'violet' });
  gpus(f, 40);
  f.text(X0, 96, 'un grupo TP: cada matriz de pesos se corta en 8', { size: 11, serif: true, hue: 'ink-soft' });

  f.text(20, 142, '--attn-dp-size 4', { size: 12, weight: 700 });
  f.text(20, 160, 'capas de attention', { size: 11, serif: true, hue: 'ink-soft' });
  for (let g = 0; g < 4; g += 1) {
    f.rect(X0 - 4 + g * 2 * STEP, 120, 2 * STEP - 2, 80, { hue: 'blue' });
    f.text(X0 + g * 2 * STEP + 2, 186, `grupo ${g}`, { size: 11, hue: 'blue', weight: 700 });
  }
  gpus(f, 130);
  f.text(20, 220, 'cada grupo tiene su propio scheduler, peticiones y KV cache', { size: 11, serif: true, hue: 'ink-soft' });

  f.text(20, 252, '--ep-size 8', { size: 12, weight: 700 });
  f.text(20, 270, 'capas de experts', { size: 11, serif: true, hue: 'ink-soft' });
  f.rect(X0 - 6, 236, 8 * STEP + 6, 72, { hue: 'violet' });
  gpus(f, 244);
  f.text(X0, 296, 'un grupo de experts, igual al grupo TP', { size: 11, serif: true, hue: 'ink-soft' });
});
