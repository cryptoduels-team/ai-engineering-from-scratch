'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-1-1', {
  height: 330,
  title: 'Prefill contra decode en el Mac de la captura',
  desc: 'Dos columnas de un run de benchmark con una petición a la vez. A la izquierda, el prefill corre un forward pass sobre 512 tokens de prompt, escribe 512 entradas de KV y devuelve el primer token tras una mediana de 162.98 ms, unos 0.32 ms por token de prompt. A la derecha, el decode corre un forward pass por cada uno de los siguientes 127 tokens, lee cada peso y cada entrada de KV cacheada cada vez, y toma una media de 4.38 ms por token.',
}, f => {
  f.kicker(20, 18, 'prefill · todo el prompt a la vez');
  f.kicker(336, 18, 'decode · un token por pase');
  f.rule(320, 8, 320, 298, { dash: 'dashed' });

  const p1 = f.box({ x: 20, y: 32, w: 284, h: 44, hue: 'olive', title: '512 ids de token del prompt', sub: 'dataset aleatorio, seed 7' });
  const p2 = f.box({ x: 20, y: 110, w: 284, h: 54, hue: 'plum', title: 'un forward pass', sub: ['512 tokens en un lote de matmuls'] });
  const p3 = f.box({ x: 20, y: 198, w: 284, h: 44, hue: 'green', title: '512 entradas de KV escritas', titleSize: 12, sub: 'se guardan para cada paso posterior' });
  f.arrow([162, p1.y + 44], [162, p2.y - 1], { style: 'call' });
  f.arrow([162, p2.y + 54], [162, p3.y - 1], { style: 'write' });
  f.text(20, 270, 'TTFT mediano 162.98 ms', { size: 12.5, weight: 700, hue: 'plum' });
  f.text(20, 290, 'unos 0.32 ms por cada token de prompt', { size: 11.5, serif: true, hue: 'ink-soft' });

  const d1 = f.box({ x: 336, y: 32, w: 284, h: 44, hue: 'olive', title: '1 token nuevo por petición', titleSize: 12, sub: 'el token último que hizo el decode' });
  const d2 = f.box({ x: 336, y: 110, w: 284, h: 54, hue: 'plum', title: 'un forward pass', sub: ['lee cada peso para un token'] });
  const d3 = f.box({ x: 336, y: 198, w: 284, h: 44, hue: 'green', title: 'lee 512 + n entradas de KV', titleSize: 12, sub: 'y escribe una más' });
  f.arrow([478, d1.y + 44], [478, d2.y - 1], { style: 'call' });
  f.arrow([478, d3.y], [478, d2.y + 55], { style: 'reply' });
  f.text(336, 270, 'TPOT media 4.38 ms', { size: 12.5, weight: 700, hue: 'plum' });
  f.text(336, 290, 'se repite por los siguientes 127 tokens', { size: 11.5, serif: true, hue: 'ink-soft' });
  f.text(20, 316, 'Qwen3-0.6B-4bit · SGLang 0.5.22 en MLX', { size: 11, serif: true, hue: 'ink-mute' });
});