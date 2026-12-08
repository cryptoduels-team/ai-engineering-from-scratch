'use strict';

const { figure } = require('../../../_shared/figkit.js');

const W = 192;
const XS = [20, 224, 428];
const ROW = [116, 186, 256, 326, 396];
const H = 44;

function lane(f, index, card, steps) {
  const x = XS[index];
  const mid = x + W / 2;
  let previous = null;
  steps.forEach((step, row) => {
    f.beat(step.beat);
    if (row === 0) f.arrow([mid, card.y + card.h], [mid, ROW[0] - 1], { style: 'call', label: step.label });
    else f.arrow([mid, previous.y + H], [mid, ROW[row] - 1], { style: step.arrow, label: step.label });
    previous = f.box({ x, y: ROW[row], w: W, h: H, hue: step.hue, dash: step.dash, double: step.double, title: step.title, sub: step.sub, titleSize: step.titleSize || 12, pad: 8 });
  });
  return previous;
}

function decision(f, index, beat, end, title, sub) {
  f.beat(beat);
  const mid = XS[index] + W / 2;
  f.arrow([mid, end.y + end.h], [mid, 475], { style: 'call', hue: 'ink-mute' });
  if (index > 0) f.arrow([XS[index - 1] + W, 498], [XS[index] - 1, 498], { style: 'call' });
  return f.box({ x: XS[index], y: 476, w: W, h: 44, hue: 'violet', title, sub, titleSize: 12 });
}

module.exports = figure('fig-planner-run', {
  height: 596,
  title: 'La corrida del planner, decisión por decisión',
  desc: 'El planner lee tres tarjetas y mapea skills a agentes. Carril uno: SendMessage para run-tests en el commit a41d7c3 retorna la tarea 954267b7 completada, y summary.json muestra 13 passed y 0 failed. Carril dos: SendMessage para review-diff retorna TASK_STATE_INPUT_REQUIRED pidiendo la rama base, el planner responde main sobre la misma tarea, la tarea se completa y review.json guarda un finding de severidad baja. Carril tres: SendMessage con bearer token para deploy retorna TASK_STATE_AUTH_REQUIRED, el planner se suscribe, un operator aprueba fuera de A2A en el primer frame, y el stream termina en TASK_STATE_COMPLETED. El planner decide tras cada carril y detendría con un test fallido o un finding de severidad alta.',
}, f => {
  f.kicker(20, 18, 'descubrir: una tarjeta por puerto, skills mapeadas a agentes');
  f.kicker(20, 466, 'decisiones');
  f.box({ x: 20, y: 540, w: 600, h: 44, hue: 'rose', dash: 'dashed', title: 'detener', sub: 'si la tarea de tests no se completa, un test falla, o un finding es de severidad alta', titleSize: 12 });

  f.beat(1);
  const cards = [
    f.box({ x: XS[0], y: 26, w: W, h: 46, hue: 'blue', title: 'test-runner', sub: 'run-tests', titleSize: 12 }),
    f.box({ x: XS[1], y: 26, w: W, h: 46, hue: 'blue', title: 'code-reviewer', sub: 'review-diff, answer-question', titleSize: 12 }),
    f.box({ x: XS[2], y: 26, w: W, h: 46, hue: 'blue', title: 'deployer', sub: 'deploy, pide bearer token', titleSize: 12 }),
  ];

  const tests = lane(f, 0, cards[0], [
    { beat: 2, hue: 'violet', title: 'SendMessage', sub: 'commit a41d7c3', label: 'delegar run-tests' },
    { beat: 3, hue: 'amber', double: true, title: 'TASK_STATE_COMPLETED', titleSize: 11.5, sub: 'tarea 954267b7', arrow: 'reply' },
    { beat: 3, hue: 'green', title: 'summary.json', sub: '13 passed, 0 failed', arrow: 'reply' },
  ]);
  decision(f, 0, 4, tests, 'tests', '13 passed, seguir');

  const review = lane(f, 1, cards[1], [
    { beat: 5, hue: 'violet', title: 'SendMessage', sub: 'refunds.diff como part raw', label: 'delegar review-diff' },
    { beat: 6, hue: 'amber', dash: 'dashed', title: 'TASK_STATE_INPUT_REQUIRED', titleSize: 11.5, sub: '¿qué rama base?', arrow: 'reply' },
    { beat: 7, hue: 'violet', title: 'SendMessage, misma tarea', titleSize: 11.5, sub: 'respuesta del contexto: main', arrow: 'call', label: 'responder' },
    { beat: 8, hue: 'amber', double: true, title: 'TASK_STATE_COMPLETED', titleSize: 11.5, sub: 'tarea 80bc7784', arrow: 'reply' },
    { beat: 8, hue: 'green', title: 'review.json', sub: '1 finding, severidad baja', arrow: 'reply' },
  ]);
  decision(f, 1, 9, review, 'review', '1 finding, 0 bloqueantes');

  const deploy = lane(f, 2, cards[2], [
    { beat: 10, hue: 'violet', title: 'SendMessage', sub: 'build 2026.10.06-1, token', label: 'delegar deploy' },
    { beat: 11, hue: 'amber', dash: 'dashed', title: 'TASK_STATE_AUTH_REQUIRED', titleSize: 11.5, sub: 'un operator debe aprobar', arrow: 'reply' },
    { beat: 12, hue: 'indigo', title: 'SubscribeToTask', sub: 'frame 1: el snapshot del Task', arrow: 'call', label: 'seguir' },
    { beat: 13, hue: 'grey', title: 'el operator aprueba', sub: 'POST /approve, no A2A', arrow: 'effect', label: 'en el frame 1' },
    { beat: 14, hue: 'amber', double: true, title: 'TASK_STATE_COMPLETED', titleSize: 11.5, sub: 'a31361b3, fin del stream', arrow: 'event', label: '3 frames más' },
  ]);
  decision(f, 2, 15, deploy, 'deploy', 'TASK_STATE_COMPLETED');
});
