'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-6-1', {
  height: 400,
  title: 'Tres preguntas eligen el layout paralelo',
  desc: 'Primero pregunta si el modelo y la KV cache que necesitas caben en una GPU. Si sí, agrega copias con paralelismo de datos. Si no, pregunta si el modelo partido cabe dentro de una máquina. Si no, agrega paralelismo de pipeline entre máquinas con paralelismo de tensor dentro de cada una. Si sí, pregunta si las GPUs tienen NVLink y si el conteo de GPUs divide el modelo de forma pareja. Si sí, usa paralelismo de tensor. Si no, usa paralelismo de pipeline dentro de la máquina.',
}, f => {
  const q1 = f.box({ x: 170, y: 20, w: 300, h: 48, hue: 'amber', title: '¿Cabe en una GPU con su cache?', titleSize: 12 });
  const dp = f.box({ x: 20, y: 120, w: 200, h: 54, hue: 'blue', title: 'paralelismo de datos', titleSize: 11, sub: '--data-parallel-size N' });
  const q2 = f.box({ x: 330, y: 120, w: 290, h: 48, hue: 'amber', title: '¿Cabe el modelo partido en una máquina?', titleSize: 11 });
  const q3 = f.box({ x: 200, y: 226, w: 250, h: 48, hue: 'amber', title: '¿NVLink y división pareja?', titleSize: 12 });
  const ppx = f.box({ x: 466, y: 226, w: 154, h: 54, hue: 'violet', title: 'pipeline + tensor', titleSize: 11, sub: 'entre máquinas' });
  const tp = f.box({ x: 150, y: 330, w: 190, h: 54, hue: 'violet', title: 'paralelismo de tensor', titleSize: 11, sub: '--tensor-parallel-size' });
  const pp = f.box({ x: 360, y: 330, w: 200, h: 54, hue: 'violet', title: 'paralelismo de pipeline', titleSize: 11, sub: '--pipeline-parallel-size' });
  f.path('M240 68 V96 H120 V119', { style: 'call' });
  f.text(150, 90, 'sí', { size: 11.5, hue: 'green', weight: 700, knock: true });
  f.path('M400 68 V96 H475 V119', { style: 'call' });
  f.text(438, 90, 'no', { size: 11.5, hue: 'rose', weight: 700, knock: true });
  f.path('M400 168 V198 H325 V225', { style: 'call' });
  f.text(366, 192, 'sí', { size: 11.5, hue: 'green', weight: 700, knock: true });
  f.path('M560 168 V198 H543 V225', { style: 'call' });
  f.text(574, 192, 'no', { size: 11.5, hue: 'rose', weight: 700, knock: true });
  f.path('M290 274 V302 H245 V329', { style: 'call' });
  f.text(266, 296, 'sí', { size: 11.5, hue: 'green', weight: 700, knock: true });
  f.path('M380 274 V302 H460 V329', { style: 'call' });
  f.text(420, 296, 'no', { size: 11.5, hue: 'rose', weight: 700, knock: true });
  f.text(20, 214, 'Más salida de un', { size: 11.5, serif: true, hue: 'ink-soft' });
  f.text(20, 230, 'modelo que cabe.', { size: 11.5, serif: true, hue: 'ink-soft' });
});