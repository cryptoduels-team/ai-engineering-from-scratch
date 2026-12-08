'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const bytesPerToken = 36 * 8 * 128 * 2;
const perGiB = bytes => Math.floor(2 ** 30 / bytes);

module.exports = figure('fig-2-4', {
  height: 320,
  title: 'Un KV cache FP8 sostiene el doble de tokens en cada GiB',
  desc: 'Tokens de KV cache calculados que caben en un GiB para Qwen3-8B, que tiene 36 capas, 8 KV heads y tamaño de head de 128. BF16 usa 2 bytes por valor, 144 KiB por token, y sostiene 7,281 tokens por GiB. FP8 usa 1 byte por valor, 72 KiB por token, y sostiene 14,563 tokens por GiB. Estos números vienen de la fórmula, no de un run.',
}, f => {
  const c = chart(f, { x: 66, y: 50, w: 540, h: 200, yDomain: [0, 18000], xDomain: [0, 1], yTicks: [0, 6000, 12000, 18000], yFormat: v => v.toLocaleString('en-US'), yLabel: 'tokens de KV por GiB' });
  c.bars([
    { name: 'BF16, 144 KiB por token', value: perGiB(bytesPerToken * 2), hue: 'grey', label: perGiB(bytesPerToken * 2).toLocaleString('en-US') },
    { name: 'FP8, 72 KiB por token', value: perGiB(bytesPerToken), hue: 'green', label: perGiB(bytesPerToken).toLocaleString('en-US') },
  ], { width: 110 });
  f.text(66, 306, 'Calculado desde los bytes por token. Nuestros runs mantuvieron el conteo de bloques fijo.', { size: 11.5, serif: true, hue: 'ink-soft' });
});