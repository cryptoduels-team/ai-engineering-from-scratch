'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-4-1', {
  height: 400,
  title: 'Un paso de decode, lanzado y reproducido',
  desc: 'Dos columnas. A la izquierda, decode eager: por cada kernel de una capa del transformer, el model runner de Python manda un launch, y el paso repite esto por cada capa. A la derecha, replay de graph: el decode CUDA graph runner manda una llamada de replay para un batch size capturado, y la GPU corre los kernels grabados de todas las capas en orden.',
}, f => {
  f.kicker(20, 18, 'A · decode eager');
  f.kicker(336, 18, 'B · replay de graph');
  f.rule(320, 8, 320, 392, { dash: 'dashed' });
  const kernels = ['rms_norm', 'qkv_proj GEMM', 'attention decode', 'o_proj GEMM', 'gate_up_proj GEMM', 'silu_and_mul', 'down_proj GEMM'];
  kernels.forEach((name, index) => {
    const y = 30 + index * 46;
    const launch = f.box({ x: 20, y, w: 84, h: 34, hue: 'blue', title: 'launch', titleSize: 11.5 });
    f.arrow(launch.right(), [144, y + 17], { style: 'call' });
    f.box({ x: 145, y, w: 160, h: 34, hue: 'violet', title: name, titleSize: 11.5 });
  });
  f.text(20, 366, 'un launch de CPU por cada kernel,', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 382, 'repetido por cada capa del modelo', { size: 11, serif: true, hue: 'ink-soft' });
  const replay = f.box({ x: 336, y: 30, w: 284, h: 52, hue: 'blue', title: 'replay(bs=16)', sub: ['una llamada de CPU para todo el paso'] });
  const graph = f.box({ x: 336, y: 124, w: 284, h: 160, hue: 'violet', title: 'decode graph capturado, bs=16', sub: ['cada capa, cada kernel', 'mismo orden que la columna A', 'shapes y direcciones fijas', 'grabado una vez al arranque'] });
  f.arrow(replay.bottom(), graph.top(), { style: 'call', label: 'una llamada' });
  f.text(336, 312, 'un batch de 13 se rellena a 16 y hace replay', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(336, 328, 'un batch arriba de max_bs no puede hacer replay', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(336, 344, 'y corre como la columna A', { size: 11, serif: true, hue: 'ink-soft' });
});