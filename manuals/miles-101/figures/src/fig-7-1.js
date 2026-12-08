'use strict';

const { figure } = require('../../../_shared/figkit.js');

const rows = [
  ['GPU ociosa, log crece', 'cuenta líneas 503', 'lee el primer error'],
  ['error FlashAttention 3', 'compute capability', 'no es Hopper: sin FA3'],
  ['Ray OutOfMemoryError', 'memoria en el kill', 'usa un modelo pequeño'],
  ['los tiempos difieren', 'pausas por calor', 'compara pasos limpios'],
  ['attention no aceptado', 'lista de ValueError', 'elige uno listado'],
];

module.exports = figure('fig-7-1', {
  height: 360,
  title: 'Empieza por lo que ves',
  desc: 'Cinco síntomas de nuestros runs, cada uno con su primer check y su arreglo. Una GPU ociosa con un log que crece significa un motor muerto. Un error de FlashAttention 3 significa una GPU que no es Hopper, porque el build de FA3 en la imagen es solo para Hopper. Un error de memoria agotada de Ray significa que el nodo estaba lleno. Tiempos de paso que difieren significan pausas por calor. Un nombre de attention rechazado por el entrenador significa un nombre que la biblioteca transformers instalada no acepta.',
}, f => {
  f.kicker(20, 28, 'síntoma', { hue: 'rose' });
  f.kicker(240, 28, 'primer check', { hue: 'amber' });
  f.kicker(440, 28, 'solución', { hue: 'green' });
  rows.forEach(([symptom, check, fix], i) => {
    const y = 42 + i * 58;
    const a = f.box({ x: 20, y, w: 190, h: 44, hue: 'rose', title: symptom, titleSize: 11.5 });
    const b = f.box({ x: 240, y, w: 166, h: 44, hue: 'amber', title: check, titleSize: 11.5, weight: 400 });
    const c = f.box({ x: 440, y, w: 180, h: 44, hue: 'green', title: fix, titleSize: 11.5, weight: 400 });
    f.arrow([a.x + a.w, y + 22], [b.x - 1, y + 22], { style: 'call' });
    f.arrow([b.x + b.w, y + 22], [c.x - 1, y + 22], { style: 'call' });
  });
  f.text(20, 342, 'La sección 7.1 tiene todos los síntomas que nos encontramos, y seis más de reportes de issues.', { size: 12, serif: true });
});