'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-2-2', {
  height: 300,
  title: 'Dónde falla el inicio te dice qué ajuste cambiar',
  desc: 'Un inicio puede fallar en tres puntos. Si falla al cargar los pesos, el modelo es demasiado grande para la GPU, así que usa pesos FP8 o más GPUs. Si falla la revisión de memoria, otros programas sostienen memoria, así que baja la fracción de memoria. Si falla la revisión de KV, la longitud máxima necesita más cache de la libre, así que baja la longitud máxima.',
}, f => {
  f.kicker(20, 18, 'el log se detiene en');
  const stages = [
    { x: 20, title: 'cargando pesos', sub: 'antes de la línea de load' },
    { x: 226, title: 'revisión de memoria', sub: 'la memoria libre es menor' },
    { x: 432, title: 'revisión de KV', sub: 'max seq len pide' },
  ];
  stages.forEach(s => f.box({ x: s.x, y: 28, w: 188, h: 50, hue: 'blue', title: s.title, sub: s.sub }));
  f.kicker(20, 120, 'la causa');
  const causes = [
    { x: 20, title: 'pesos muy grandes', sub: 'para esta GPU' },
    { x: 226, title: 'memoria compartida', sub: 'otros programas la usan' },
    { x: 432, title: 'cache demasiado chica', sub: 'para una petición completa' },
  ];
  causes.forEach(c => f.box({ x: c.x, y: 130, w: 188, h: 50, hue: 'rose', title: c.title, sub: c.sub }));
  f.kicker(20, 222, 'cambia esto');
  const fixes = [
    { x: 20, title: 'pesos FP8', sub: 'o --tensor-parallel-size' },
    { x: 226, title: 'baja la fracción', sub: '--gpu-memory-utilization' },
    { x: 432, title: 'contexto más corto', sub: '--max-model-len' },
  ];
  fixes.forEach(c => f.box({ x: c.x, y: 232, w: 188, h: 50, hue: 'green', title: c.title, sub: c.sub }));
  [114, 320, 526].forEach(x => {
    f.arrow([x, 78], [x, 129], { style: 'fail' });
    f.arrow([x, 180], [x, 231], { style: 'call' });
  });
});