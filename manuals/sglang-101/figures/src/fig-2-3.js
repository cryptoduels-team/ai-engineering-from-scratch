'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

const LEFT = 70;
const SCALE = 0.12;
const POOL = 4096;
const px = tokens => LEFT + tokens * SCALE;

module.exports = figure('fig-2-3', {
  height: 250,
  title: 'Por qué cinco peticiones caben en 4,096 tokens y seis no',
  desc: 'Dos barras muestran un KV pool de 4,096 tokens. En la primera, cinco peticiones reservan cada una 256 tokens de prompt y 512 de salida, 3,840 tokens en total, con 256 tokens libres. En la segunda, una sexta petición necesitaría 768 tokens más y se sale 512 tokens del final del pool, así que el scheduler la deja en espera.',
}, f => {
  const end = px(POOL);
  f.rule(end, 30, end, 176, { hue: 'ink', dash: 'dashed' });
  f.text(end + 4, 26, 'fin', { size: 11, hue: 'ink-soft' });

  f.kicker(LEFT, 26, 'admitidas: cinco peticiones');
  for (let i = 0; i < 5; i += 1) {
    const x = px(i * 768);
    f.rect(x, 36, 256 * SCALE, 28, { hue: 'green' });
    f.rect(x + 256 * SCALE, 36, 512 * SCALE, 28, { hue: 'amber' });
  }
  f.rect(px(3840), 36, 256 * SCALE, 28, { hue: 'grey' });
  f.text(LEFT, 84, 'cada petición reserva 256 prompt + 512 salida = 768 tokens', { size: 11, serif: true, hue: 'ink-soft' });

  f.kicker(LEFT, 120, 'una sexta petición pediría 4,608');
  for (let i = 0; i < 5; i += 1) {
    const x = px(i * 768);
    f.rect(x, 130, 256 * SCALE, 28, { hue: 'green' });
    f.rect(x + 256 * SCALE, 130, 512 * SCALE, 28, { hue: 'amber' });
  }
  f.rect(px(3840), 130, 256 * SCALE, 28, { hue: 'green' });
  f.rect(end, 130, 512 * SCALE, 28, { fill: color('rose-fill'), stroke: color('rose-ink'), dash: 'dashed' });

  f.rule(LEFT, 182, end, 182, { hue: 'ink' });
  f.rule(LEFT, 178, LEFT, 186, { hue: 'ink' });
  f.rule(px(3840), 178, px(3840), 186, { hue: 'ink' });
  f.rule(end, 178, end, 186, { hue: 'ink' });
  f.text(LEFT, 200, '0', { size: 11, hue: 'ink-soft', anchor: 'middle' });
  f.text(px(3840) - 3, 200, '3,840', { size: 11, hue: 'ink-soft', anchor: 'end' });
  f.text(end + 3, 200, '4,096', { size: 11, hue: 'ink-soft' });

  const legend = [['green', 'KV de prompt', 70], ['amber', 'salida reservada', 190], ['grey', 'libre', 350], ['rose', 'no cabe', 430]];
  for (const [hue, label, x] of legend) {
    f.rect(x, 222, 14, 12, { hue, dash: hue === 'rose' ? 'dashed' : undefined });
    f.text(x + 20, 232, label, { size: 11, serif: true, hue: 'ink-soft' });
  }
});