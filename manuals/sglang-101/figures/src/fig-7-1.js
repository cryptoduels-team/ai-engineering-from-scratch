'use strict';

const { figure } = require('../../../_shared/figkit.js');

const key = [
  ['SIGTERM al proceso principal: /health devuelve 503 y arranca el drain', 'state'],
  ['las peticiones restantes llegan a 0, logueado cada 5 s durante el drain', 'state'],
  ['ShutdownReq va a los schedulers, que tienen 15 s para salir', 'state'],
  ['salida forzada si el servidor está UnHealthy o hay SGL_FORCE_SHUTDOWN', 'fail'],
  ['SIGTERM a todo el grupo de procesos: scheduler_0 sale primero con -15', 'fail'],
  ['el padre lee un hijo caído y mata el árbol sin drain', 'fail'],
];

module.exports = figure('fig-7-1', {
  height: 430,
  title: 'Tres formas en que se detiene un servidor SGLang',
  desc: 'Un servidor SGLang sirviendo que recibe SIGTERM en su proceso principal hace drain, manda ShutdownReq y sale con código 0. El mismo servidor forzado a salir salta el drain, y un SIGTERM mandado a todo el grupo de procesos mata primero al hijo scheduler, así que el padre toma la ruta de crash y mata el árbol de procesos.',
}, f => {
  f.kicker(20, 22, 'ruta elegante');
  f.box({ x: 20, y: 36, w: 110, h: 56, hue: 'amber', title: 'sirviendo', sub: ['/health 200'] });
  f.box({ x: 170, y: 36, w: 120, h: 56, hue: 'amber', title: 'drenando', sub: ['/health 503', 'drain cada 5 s'] });
  f.box({ x: 330, y: 36, w: 120, h: 56, hue: 'blue', title: 'ShutdownReq', sub: ['15 s to exit'] });
  f.box({ x: 490, y: 36, w: 130, h: 56, hue: 'amber', title: 'sale con 0', titleSize: 12, sub: ['drain en 13 s'], double: true });
  f.arrow([130, 64], [169, 64], { style: 'state' });
  f.arrow([290, 64], [329, 64], { style: 'state' });
  f.arrow([450, 64], [489, 64], { style: 'state' });
  f.step(150, 46, 1, { hue: 'amber' });
  f.step(310, 46, 2, { hue: 'amber' });
  f.step(470, 46, 3, { hue: 'amber' });

  f.kicker(170, 132, 'forzado');
  f.box({ x: 150, y: 146, w: 180, h: 50, hue: 'rose', title: 'force_exit_handler', sub: ['suelta el trabajo en curso'], double: true });
  f.line(230, 92, 230, 145, { style: 'fail' });
  f.step(246, 118, 4, { hue: 'rose' });

  f.kicker(100, 228, 'señal mandada al grupo');
  f.box({ x: 20, y: 242, w: 180, h: 50, hue: 'rose', title: 'scheduler_0 sale -15', sub: ['el hijo muere primero'] });
  f.box({ x: 260, y: 242, w: 180, h: 50, hue: 'rose', title: 'SIGQUIT', sub: ['kill_process_tree'], double: true });
  f.line(75, 92, 75, 241, { style: 'fail' });
  f.arrow([200, 267], [259, 267], { style: 'fail' });
  f.step(91, 170, 5, { hue: 'rose' });
  f.step(230, 252, 6, { hue: 'rose' });

  key.forEach(([line, style], index) => {
    const y = 326 + index * 17;
    f.step(30, y - 4, index + 1, { hue: style === 'fail' ? 'rose' : 'amber' });
    f.text(48, y, line, { size: 11, serif: true, hue: 'ink-soft' });
  });
});
