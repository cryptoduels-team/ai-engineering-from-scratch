'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-8-3', {
  height: 360,
  title: 'Dos arreglos para dos mitades distintas',
  desc: 'El entrenador y el motor calculan el mismo modelo con kernels distintos, así que sus log probabilities difieren. La inferencia determinista arregla solo la mitad del motor: la misma entrada da la misma salida para cualquier batch. El modo on-policy verdadero arregla la brecha misma al hacer que ambos lados usen los mismos kernels, lo que solo funciona donde su contrato se sostiene: FlashAttention 3 en GPUs Hopper, compute capability 9.0, y modelos Qwen3 densos.',
}, f => {
  const trainer = f.box({ x: 20, y: 40, w: 270, h: 76, hue: 'blue', title: 'entrenador, FSDP', sub: ['su propio kernel de attention', 'su propio orden de matmul y suma'] });
  const engine = f.box({ x: 350, y: 40, w: 270, h: 76, hue: 'violet', title: 'motor, SGLang', sub: ['su backend de attention', 'el orden de suma cambia con el batch'] });
  f.arrow([trainer.x + trainer.w, 78], [engine.x - 1, 78], { style: 'fail', head: false });
  f.text(320, 140, 'brecha ~0.015', { size: 11.5, anchor: 'middle', hue: 'rose' });

  const det = f.box({ x: 350, y: 156, w: 270, h: 64, hue: 'amber', title: 'inferencia determinista', sub: ['el motor se repite, cualquier batch'] });
  f.arrow([485, engine.y + engine.h], [485, det.y - 1], { style: 'state' });
  f.text(350, 238, 'la brecha queda ~0.015 en nuestros runs', { size: 11.5, hue: 'rose' });

  const contract = f.box({ x: 20, y: 156, w: 270, h: 64, hue: 'green', title: 'contrato on-policy verdadero', titleSize: 12, sub: ['mismos kernels en ambos lados'] });
  f.arrow([155, trainer.y + trainer.h], [155, contract.y - 1], { style: 'state' });
  f.text(20, 238, 'la brecha va a cero donde el contrato se sostiene', { size: 11.5, hue: 'green' });

  f.kicker(20, 278, 'lo que fija el contrato en Miles main');
  f.text(20, 300, 'FlashAttention 3 en ambos lados, solo GPUs Hopper', { size: 12, serif: true });
  f.text(20, 320, 'solo modelos Qwen3 densos', { size: 12, serif: true });
  f.text(20, 344, 'Un GB10 es compute capability 12.1, así que el contrato no arranca ahí.', { size: 12, serif: true, hue: 'ink-soft' });
});