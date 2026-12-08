'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-4-6', {
  height: 420,
  title: 'Un paso EAGLE con steps 3, topk 1 y 4 draft tokens',
  desc: 'Cuatro etapas de arriba a abajo. El modelo draft corre tres pasos y propone los draft tokens d1, d2 y d3. El modelo target corre un forward en modo TARGET_VERIFY sobre las posiciones del draft. Acepta d1 y d2, rechaza d3 y agrega su token bonus, así que se comprometen tres tokens y la acceptance length es 3. Luego el modelo draft lee los tokens aceptados en modo DRAFT_EXTEND_V2 para el siguiente paso.',
}, f => {
  f.beat(1);
  f.kicker(20, 18, '1 · draft, num_steps 3, topk 1');
  const drafts = ['d1', 'd2', 'd3'].map((name, index) => {
    f.beat(index + 1);
    if (index) f.arrow([20 + (index - 1) * 150 + 120, 50], [20 + index * 150 - 1, 50], { style: 'model' });
    return f.box({ x: 20 + index * 150, y: 28, w: 120, h: 44, hue: 'plum', title: name, sub: `draft paso ${index + 1}` });
  });
  f.beat(4);
  f.kicker(20, 104, '2 · verify, un forward del target');
  f.arrow([320, drafts[0].y + drafts[0].h], [320, 113], { style: 'call', label: '4 draft tokens', labelX: 320 });
  const verify = f.box({ x: 20, y: 114, w: 600, h: 48, hue: 'violet', title: 'modelo target, ForwardMode TARGET_VERIFY', titleSize: 12, sub: 'puntúa d1, d2, d3 y la siguiente posición con un tree mask' });
  f.beat(5);
  f.kicker(20, 196, '3 · acepta el match más largo');
  f.arrow([310, verify.y + verify.h], [310, 205], { style: 'reply' });
  const results = [
    { title: 'd1', sub: 'aceptado', hue: 'green' },
    { title: 'd2', sub: 'aceptado', hue: 'green' },
    { title: 'd3', sub: 'rechazado', hue: 'rose', dash: 'dashed' },
    { title: 'bonus', sub: 'del target', hue: 'green' },
  ];
  results.forEach((item, index) => f.box({ x: 20 + index * 150, y: 206, w: 130, h: 46, ...item }));
  f.beat(6);
  f.kicker(20, 286, '4 · commit y recarga');
  f.box({ x: 20, y: 296, w: 290, h: 56, hue: 'amber', title: 'commit de 3 tokens', sub: ['acceptance length 3', 'd1, d2, bonus'] });
  f.beat(7);
  f.arrow([310, 324], [329, 324], { style: 'model' });
  f.box({ x: 330, y: 296, w: 290, h: 56, hue: 'plum', title: 'modelo draft, DRAFT_EXTEND_V2', sub: ['lee d1, d2, bonus', 'listo para el siguiente paso'] });
  f.text(20, 384, 'sin especulación, esos mismos tres tokens toman tres forwards del target', { size: 11, serif: true, hue: 'ink-soft' });
});
