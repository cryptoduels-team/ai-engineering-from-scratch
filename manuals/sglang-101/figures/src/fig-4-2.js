'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-4-2', {
  height: 300,
  title: 'Qué batches de decode hacen replay de un graph',
  desc: 'Un batch de decode llega al decode CUDA graph runner en una GPU de 80 GB con tensor parallel size 1, donde max_bs es 256. Un batch de 13 cabe y hace replay del graph capturado para 16. Un batch de 256 hace replay del graph más grande. Un batch de 300 está arriba de max_bs y corre eager, un launch por kernel, y el log del scheduler muestra cuda graph False.',
}, f => {
  f.kicker(20, 18, 'decode batch');
  f.kicker(250, 18, 'can_run_graph');
  f.kicker(450, 18, 'qué corre');
  const cases = [
    { y: 30, bs: 'bs = 13', test: '13 <= 256', run: 'replay graph 16', sub: '3 slots de relleno', hue: 'violet', ok: true },
    { y: 110, bs: 'bs = 256', test: '256 <= 256', run: 'replay graph 256', sub: 'bucket más grande', hue: 'violet', ok: true },
    { y: 190, bs: 'bs = 300', test: '300 > 256', run: 'forward eager', sub: 'cuda graph: False', hue: 'rose', ok: false },
  ];
  for (const c of cases) {
    const batch = f.box({ x: 20, y: c.y, w: 150, h: 48, hue: 'amber', title: c.bs, sub: 'peticiones en curso' });
    const test = f.box({ x: 250, y: c.y, w: 130, h: 48, hue: 'blue', title: c.test, sub: c.ok ? 'cabe' : 'demasiado grande' });
    const run = f.box({ x: 450, y: c.y, w: 170, h: 48, hue: c.hue, title: c.run, sub: c.sub, dash: c.ok ? undefined : 'dashed' });
    f.arrow(batch.right(), [249, c.y + 24], { style: 'call' });
    f.arrow(test.right(), [449, c.y + 24], { style: c.ok ? 'call' : 'fail' });
  }
  f.text(20, 268, 'tamaños capturados: 1, 2, 4, 8, 12, luego 16 a 256 en pasos de 8', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 286, 'max_bs 256 es el por defecto en una GPU de 80 GB con TP 1', { size: 11, serif: true, hue: 'ink-soft' });
});