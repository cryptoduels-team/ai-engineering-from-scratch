'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-8-1', {
  height: 270,
  title: 'Un servidor con -tp 4 corre seis procesos',
  desc: 'vllm serve arranca un proceso servidor de la API. Arranca un proceso núcleo del motor, que corre el planificador y el gestor de KV cache. El núcleo del motor arranca un proceso de GPU por cada GPU, cuatro procesos de GPU para tensor parallel size 4. Seis procesos en total.',
}, f => {
  const api = f.box({ x: 230, y: 20, w: 180, h: 48, hue: 'blue', title: 'servidor de la API', titleSize: 11.5, sub: 'HTTP, tokenizador' });
  const core = f.box({ x: 230, y: 104, w: 180, h: 48, hue: 'blue', title: 'núcleo del motor', titleSize: 11.5, sub: 'planificador, gestor de KV' });
  f.arrow([320, 68], [320, 103], { style: 'event', label: 'ZeroMQ', labelX: 328 });
  for (let i = 0; i < 4; i += 1) {
    const x = 32 + i * 150;
    f.box({ x, y: 196, w: 126, h: 48, hue: 'violet', title: `GPU ${i}, rank ${i}`, sub: 'proceso de GPU' });
    f.path(`M320 152 V174 H${x + 63} V195`, { style: 'call' });
  }
  f.text(20, 264, 'Conteo: 1 servidor de la API + 1 núcleo del motor + 4 procesos de GPU = 6 procesos.', { size: 11.5, serif: true, hue: 'ink-soft' });
});