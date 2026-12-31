'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-2-1', {
  height: 420,
  title: 'Los tres procesos de un servidor SGLang',
  desc: 'Un cliente envía POST /generate al proceso principal, pid 5782, que sostiene el servidor HTTP y el TokenizerManager. Un TokenizedGenerateReqInput va por ZMQ a scheduler_0, pid 5909, que corre el modelo MLX. Un BatchTokenIDOutput va al detokenizador, que manda un BatchStrOutput de vuelta al proceso principal, y el proceso principal responde al cliente.',
}, f => {
  const client = f.box({ x: 20, y: 16, w: 170, h: 40, hue: 'olive', title: 'client', sub: ['curl o el benchmark'] });
  const main = f.box({ x: 20, y: 90, w: 170, h: 80, hue: 'blue', title: 'main · pid 5782', sub: ['HTTP server', 'TokenizerManager'] });
  const sched = f.box({ x: 235, y: 90, w: 190, h: 80, hue: 'blue', title: 'scheduler_0 · pid 5909', titleSize: 12, sub: ['cola y lotes', 'KV pool y árbol radix'] });
  const detok = f.box({ x: 470, y: 90, w: 150, h: 80, hue: 'blue', title: 'detokenizador', sub: ['ids de token a texto'] });
  const model = f.box({ x: 235, y: 214, w: 190, h: 48, hue: 'violet', title: 'modelo MLX', sub: ['Qwen3-0.6B-4bit'] });

  f.arrow([70, client.y + client.h], [70, main.y - 1], { style: 'call' });
  f.step(52, 73, 1);
  f.arrow([main.x + main.w, 115], [sched.x - 1, 115], { style: 'event' });
  f.step(212, 101, 2);
  f.arrow([330, sched.y + sched.h], [330, model.y - 1], { style: 'model' });
  f.step(348, 192, 3);
  f.arrow([sched.x + sched.w, 115], [detok.x - 1, 115], { style: 'event' });
  f.step(447, 101, 4);
  f.path(`M545 ${detok.y + detok.h} L545 300 L105 300 L105 ${main.y + main.h + 1}`, { style: 'event' });
  f.step(470, 286, 5);
  f.arrow([150, main.y - 1], [150, client.y + client.h + 1], { style: 'reply' });
  f.step(168, 73, 6);

  f.kicker(20, 340, 'los pasos numerados');
  const key = [
    ['POST /generate por HTTP', 20, 362],
    ['TokenizedGenerateReqInput por ZMQ', 20, 384],
    ['forward pass y muestreo', 20, 406],
    ['BatchTokenIDOutput por ZMQ', 330, 362],
    ['BatchStrOutput por ZMQ', 330, 384],
    ['respuesta HTTP con el texto', 330, 406],
  ];
  key.forEach(([label, x, y], index) => {
    f.step(x + 9, y - 4, index + 1);
    f.text(x + 26, y, label, { size: 11, serif: true, hue: 'ink-soft' });
  });
});