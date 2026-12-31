'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-8-4', {
  height: 346,
  title: 'Los cuatro pasos de una actualización soportada',
  desc: 'Cuatro pasos de actualización de arriba a abajo: el podcertificate-controller, atelet en cada node, los workers, y luego el API server con el controller y el dataplane. Los actores en running siguen corriendo en los dos primeros pasos, y en una run los suspends y resumes fallaron por 24 segundos en el paso de atelet. En el paso de workers cada actor recibe SIGTERM, con 30 minutos solo si su proceso sobrevive la señal, y un actor que nada suspende se vuelve crashed. El último paso migra el schema de la base de datos, que un rollback no deshace.',
}, f => {
  const LEFT = 20;
  const WIDE = 240;
  const RIGHT = 310;
  const TALL = 60;
  const row = index => 30 + index * 80;
  f.kicker(LEFT, 20, 'qué se mueve, en este orden');
  f.kicker(RIGHT, 20, 'qué ve un actor en running');
  const steps = [
    { hue: 'blue', title: '1  podcertificate-controller', sub: ['firma certificados de componente'] },
    { hue: 'violet', title: '2  atelet', sub: ['un node a la vez'] },
    { hue: 'violet', title: '3  workers', sub: ['10 por ciento de un pool en cada lote'] },
    { hue: 'blue', title: '4  ate-api-server y el resto', sub: ['ate-idp-server, CRDs, ate-controller,', 'router, egress, SandboxConfig'] },
  ];
  steps.forEach((step, index) => {
    f.box({ x: LEFT, y: row(index), w: WIDE, h: TALL, pad: 6, ...step });
    if (index) f.arrow([LEFT + WIDE / 2, row(index - 1) + TALL], [LEFT + WIDE / 2, row(index) - 1], {});
  });
  const across = (index, style) => f.arrow([LEFT + WIDE, row(index) + TALL / 2], [RIGHT - 1, row(index) + TALL / 2], { style });
  f.box({ x: RIGHT, y: row(0), w: 310, h: TALL, hue: 'green', title: 'nada', sub: ['el actor sigue activo'] });
  f.box({ x: RIGHT, y: row(1), w: 310, h: TALL, hue: 'green', title: 'sigue activo', sub: ['en la prueba, suspender y reanudar', 'falló en el nodo durante 24 s'] });
  f.box({ x: RIGHT, y: row(2), w: 176, h: TALL, hue: 'amber', title: 'SIGTERM', sub: ['30 min para suspender', 'si el proceso sigue vivo'], titleSize: 12, pad: 6, strokeWidth: 2 });
  f.box({ x: RIGHT + 204, y: row(2), w: 106, h: TALL, hue: 'rose', title: 'CRASHED', sub: ['si nada', 'lo suspende'], titleSize: 12, pad: 6 });
  f.box({ x: RIGHT, y: row(3), w: 310, h: TALL, hue: 'teal', title: 'migración del esquema', sub: ['posible corte puntual de la API', 'revertir no deshace la migración'] });
  across(0, 'call');
  across(1, 'call');
  across(2, 'state');
  across(3, 'write');
  f.arrow([RIGHT + 176, row(2) + TALL / 2], [RIGHT + 203, row(2) + TALL / 2], { style: 'fail' });
});
