'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-6-2', {
  height: 236,
  title: 'Un token por una capa MoE',
  desc: 'Cuatro etapas de izquierda a derecha. TopK elige experts para cada token. El dispatcher, elegido con moe-a2a-backend, mueve los tokens a las GPUs que sostienen esos experts. MoeRunner calcula los experts locales con una multiplicación de matrices agrupada elegida con moe-runner-backend. El dispatcher combina los resultados y los devuelve.',
}, f => {
  const w = 142;
  const y = 40;
  const h = 92;
  const stages = [
    { x: 20, hue: 'violet', title: 'TopK', sub: ['elige experts', 'para cada token'] },
    { x: 176, hue: 'indigo', title: 'dispatch', sub: ['los tokens van a', 'las GPUs expert'] },
    { x: 332, hue: 'plum', title: 'MoeRunner', sub: ['multiplicación', 'de matrices'] },
    { x: 488, hue: 'indigo', title: 'combine', sub: ['los resultados', 'vuelven a tokens'] },
  ];
  f.kicker(20, 22, 'una capa MoE, cada paso');
  const boxes = stages.map(stage => f.box({ x: stage.x, y, w, h, hue: stage.hue, title: stage.title, sub: stage.sub }));
  for (let i = 0; i < boxes.length - 1; i += 1) {
    f.arrow(boxes[i].right(), [boxes[i + 1].x - 1, boxes[i].cy], { style: i === 0 ? 'call' : 'event' });
  }
  f.text(176, 156, '--moe-a2a-backend', { size: 11, hue: 'indigo' });
  f.text(332, 156, '--moe-runner-backend', { size: 11, hue: 'plum' });
  f.text(488, 156, '--moe-a2a-backend', { size: 11, hue: 'indigo' });
  f.rule(20, 176, 630, 176, { hue: 'ink-mute', opacity: 0.4 });
  f.text(20, 198, '--deepep-mode auto: normal para batches de prefill, low_latency para decode', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 218, 'los backends all-to-all fijan --ep-size a --tp-size', { size: 11, serif: true, hue: 'ink-soft' });
});
