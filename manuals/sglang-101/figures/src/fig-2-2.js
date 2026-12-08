'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-2-2', {
  height: 400,
  title: 'Un turno del loop del scheduler',
  desc: 'ingest_requests drena las peticiones nuevas, calc_priority ordena la cola de espera con el fcfs por defecto, y PrefillAdder.add_one_req admite peticiones mientras el presupuesto de KV lo permita. Si se admite algo, el turno corre un batch de prefill; si no, un paso de decode por cada petición en curso. process_batch_result luego agrega tokens y revisa stops, y arranca el siguiente turno.',
}, f => {
  f.beat(1);
  const ingest = f.box({ x: 100, y: 16, w: 300, h: 48, hue: 'amber', title: 'ingest_requests', sub: ['drena ZMQ, agrega a la cola de espera'] });
  f.beat(2);
  f.arrow([250, 64], [250, 85], { style: 'state' });
  const order = f.box({ x: 100, y: 86, w: 300, h: 48, hue: 'amber', title: 'calc_priority', sub: ['ordena la cola: fcfs por defecto'] });
  f.beat(3);
  f.arrow([250, order.y + order.h], [250, 155], { style: 'state' });
  const adder = f.box({ x: 100, y: 156, w: 300, h: 48, hue: 'green', title: 'PrefillAdder.add_one_req', sub: ['admite mientras el presupuesto KV lo permita'] });
  f.beat(4);
  f.arrow([170, adder.y + adder.h], [170, 247], { style: 'model', label: 'admitido' });
  f.arrow([340, adder.y + adder.h], [340, 247], { style: 'model', label: 'nada admitido' });
  const prefill = f.box({ x: 20, y: 248, w: 250, h: 48, hue: 'plum', title: 'batch de prefill', sub: ['forward EXTEND de las admitidas'] });
  const decode = f.box({ x: 300, y: 248, w: 300, h: 48, hue: 'plum', title: 'paso de decode', sub: ['un token por cada petición en curso'] });
  f.beat(5);
  f.arrow([170, prefill.y + prefill.h], [170, 335], { style: 'call' });
  f.arrow([340, decode.y + decode.h], [340, 335], { style: 'call' });
  const done = f.box({ x: 100, y: 336, w: 300, h: 48, hue: 'amber', title: 'process_batch_result', sub: ['agrega tokens, revisa stops, manda resultados'] });
  f.beat(6);
  f.path(`M${done.x + done.w} 360 L620 360 L620 40 L${ingest.x + ingest.w + 1} 40`, { style: 'state' });
  f.text(520, 33, 'siguiente turno', { size: 11, hue: 'amber', anchor: 'middle', knock: true });
});