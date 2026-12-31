'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-6-8', {
  height: 420,
  title: 'El camino de un intento de nodo que falla',
  desc: 'Una figura de decisión. Un intento de nodo lanza, o corre más allá de su timeout y falla con NodeTimeoutError. La primera comprobación es retry_on con intentos restantes: sí corre el nodo de nuevo, como hizo flaky en los intentos 1 a 3 con retry_on ValueError. Sin intentos restantes, o con una excepción que retry_on rechaza, la siguiente comprobación es un error_handler. Con un handler, el nodo __error_handler__flaky corre y su Command va a report. Sin handler, invoke lanza, como hizo ValueError upstream failed on try 1 con el retry_on default.',
}, f => {
  const attempt = f.box({ x: 170, y: 14, w: 300, h: 44, hue: 'indigo', title: 'falla un intento de nodo', sub: 'una excepción, o NodeTimeoutError' });
  f.box({ x: 500, y: 14, w: 126, h: 44, hue: 'grey', title: 'timeout', sub: 'lento, 0.05 s', titleSize: 12, pad: 6 });
  f.arrow([499, 36], [attempt.x + attempt.w + 1, 36], { style: 'fail' });
  const retry = f.box({ x: 170, y: 100, w: 300, h: 44, hue: 'grey', title: '¿retry_on coincide, quedan intentos?', sub: 'RetryPolicy del nodo' });
  f.arrow([320, 58], [320, 99], { style: 'fail' });
  f.path('M170 122 H150 V36 H169', { style: 'call' });
  f.text(20, 74, 'sí: corre de nuevo', { size: 11.5, weight: 700 });
  f.text(20, 90, 'flaky, intentos 1 a 3', { size: 11, serif: true, hue: 'ink-soft' });
  f.box({ x: 170, y: 196, w: 300, h: 44, hue: 'grey', title: '¿error_handler puesto?', sub: 'en el nodo o con set_node_defaults' });
  f.arrow([320, 144], [320, 195], { style: 'call', label: 'no', note: 'ValueError con el retry_on default' });
  const node = f.box({ x: 20, y: 296, w: 280, h: 44, hue: 'indigo', title: '__error_handler__flaky', sub: "Command(goto='report')" });
  f.path(`M260 240 V268 H160 V${node.y - 1}`, { style: 'call' });
  f.text(150, 262, 'sí', { size: 11.5, weight: 700, anchor: 'end' });
  const raise = f.box({ x: 340, y: 296, w: 280, h: 44, hue: 'rose', title: 'invoke lanza', sub: 'ValueError: upstream failed on try 1' });
  f.path(`M380 240 V268 H480 V${raise.y - 1}`, { style: 'fail' });
  f.text(490, 262, 'no', { size: 11.5, weight: 700 });
  f.box({ x: 20, y: 364, w: 280, h: 44, hue: 'indigo', title: 'report', sub: 'status: recovered from flaky' });
  f.arrow([160, 340], [160, 363], { style: 'call' });
  f.text(330, 392, 'La ejecución sigue solo por el camino izquierdo.', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(340, 408, 'El camino de la derecha termina la ejecución.', { size: 11, serif: true, hue: 'ink-soft' });
});
