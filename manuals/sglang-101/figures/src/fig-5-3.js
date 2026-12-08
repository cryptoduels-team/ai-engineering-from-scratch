'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-5-3', {
  height: 420,
  title: 'Seis preguntas para un benchmark de SGLang publicado',
  desc: 'Seis preguntas en una columna: versión declarada, workload igual al tuyo, presupuestos de memoria iguales, concurrencia bajo el límite del graph, flags mapeados entre engines, y quién pagó. Un no en cualquier pregunta lleva directo a lo que el resultado aún puede decirte. Seis respuestas sí llevan a probar el mecanismo en tu propio servidor.',
}, f => {
  const questions = [
    ['1 · ¿versión de SGLang declarada?', 'un build desconocido: solo anécdota'],
    ['2 · ¿el workload es el tuyo?', 'describe otro workload'],
    ['3 · ¿presupuestos de memoria iguales?', 'compara dos tamaños de KV pool'],
    ['4 · ¿concurrencia < límite del graph?', 'midió decode eager'],
    ['5 · ¿flags mapeados entre engines?', 'un error de flag puede decidirlo'],
    ['6 · ¿se declara quién pagó?', 'léelo como el dicho de esa parte'],
  ];
  questions.forEach(([question, outcome], index) => {
    const y = 20 + index * 58;
    f.box({ x: 20, y, w: 300, h: 34, hue: 'amber', title: question, titleSize: 12 });
    f.arrow([320, y + 17], [372, y + 17], { style: 'fail', label: 'no', labelX: 346 });
    f.text(380, y + 21, outcome, { size: 11, serif: true, hue: 'rose' });
    if (index < questions.length - 1) f.arrow([170, y + 34], [170, y + 57], { style: 'call' });
  });
  const y = 20 + questions.length * 58;
  f.arrow([170, y - 24], [170, y + 1], { style: 'call', label: 'sí' });
  f.box({ x: 20, y: y + 2, w: 300, h: 40, hue: 'olive', title: 'prueba el mecanismo en tu servidor', titleSize: 12 });
});
