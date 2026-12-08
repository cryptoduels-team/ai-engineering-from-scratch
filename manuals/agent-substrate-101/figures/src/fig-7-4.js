'use strict';

const path = require('path');
const { figure, color } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const summary = name => load(path.join(__dirname, '../../capture/lab/summary', name));
const loss = summary('dependency-loss-x86.json').outages.postgres;
const idle = summary('failures-x86.json').idle_watch;
const resume = summary('resume-x86.json').node_local.points;
const kagent = summary('kagent-turns-x86.json');
const running = loss.summary.running;
const failed = Object.entries(running.codes).filter(([code]) => code !== '200').reduce((sum, [, count]) => sum + count, 0);
const at = mib => resume.find(point => point.x === mib).seconds.median.toFixed(2);
const stillRunning = idle.states.ACTOR_STATE_RUNNING === idle.samples_after_last_request;
if (!stillRunning) throw new Error('fig-7-4: the idle watch has a sample that is not RUNNING');
const actors = Math.max(...kagent.parallel_workers.map(sample => sample.actors));
const overhead = (kagent.resume_seconds.turns_only.median + kagent.suspend_seconds.median).toFixed(2);

const questions = [
  { ask: '¿El agente corre solo en CPU?', proof: 'un actor no puede usar GPU en v1.0.0', choice: 'un pod por agente', why: 'en un node GPU', hue: 'grey' },
  { ask: '¿El agente está idle la mayor parte del tiempo?', proof: 'un actor ocupado retiene su worker todo el día', choice: 'un pod por agente', why: 'no liberas capacidad', hue: 'grey' },
  { ask: '¿El estado debe sobrevivir el tiempo idle?', proof: `un resume tomó ${at(200)} s a 200 MiB, ${at(1000)} s a 1000 MiB`, choice: 'una sandbox por session', why: 'sin snapshot, sin object store', hue: 'grey' },
  { ask: '¿Puedes operar Postgres?', proof: `Postgres fuera ${loss.outage_seconds} s: ${failed} requests fallaron`, choice: 'una sandbox hospedada', why: 'una API y sin cluster', hue: 'grey' },
  { ask: '¿Algo llama SuspendActor?', proof: `idle ${idle.seconds} s: aún RUNNING en cada muestra`, choice: 'un harness primero', why: 'kagent suspende tras cada turno', hue: 'plum' },
];
const LEFT = 20;
const WIDE = 356;
const RIGHT = 420;
const TOP = 34;
const TALL = 52;
const PITCH = 76;

module.exports = figure('fig-7-4', {
  height: 500,
  title: 'Cinco preguntas que deciden si Agent Substrate encaja',
  desc: `Cinco preguntas en una columna, cada una con el hecho o la run detrás. Un no en cualquier pregunta lleva a una opción más simple: un pod por agente en un node GPU, un pod por agente, una sandbox por session, una sandbox hospedada, o un harness que debe venir primero. Cinco respuestas sí llevan a Agent Substrate, donde un worker corrió ${actors} actores a la vez y un turno de kagent pagó ${overhead} segundos de resume y suspend.`,
}, f => {
  f.kicker(LEFT, 20, 'responde en este orden');
  f.kicker(RIGHT, 20, 'en el primer no, elige');
  questions.forEach((question, index) => {
    const y = TOP + index * PITCH;
    f.rect(LEFT, y, WIDE, TALL, { fill: color('paper'), stroke: color('ink') });
    f.step(LEFT + 22, y + TALL / 2, index + 1);
    f.text(LEFT + 44, y + 22, question.ask, { size: 12.5, weight: 700 });
    f.text(LEFT + 44, y + 40, question.proof, { size: 11, serif: true, hue: 'ink-soft' });
    f.arrow([LEFT + WIDE, y + TALL / 2], [RIGHT - 1, y + TALL / 2], { style: 'call', label: 'no' });
    f.box({ x: RIGHT, y: y + 3, w: 200, h: TALL - 6, hue: question.hue, title: question.choice, titleSize: 11.5, sub: question.why, pad: 6 });
    f.arrow([LEFT + 22, y + TALL], [LEFT + 22, y + PITCH - 1], { style: 'call', label: 'sí' });
  });
  const y = TOP + questions.length * PITCH;
  f.rect(LEFT, y, 600, 76, { hue: 'blue', strokeWidth: 2.4 });
  f.text(LEFT + 20, y + 30, 'Elige Agent Substrate', { size: 16, weight: 700, hue: 'blue' });
  f.text(LEFT + 20, y + 50, 'muchos actores stateful en pocos worker pods', { size: 12, serif: true });
  f.text(LEFT + 20, y + 66, `un worker corrió ${actors} actores a la vez, y un turno de kagent pagó ${overhead} s de resume y suspend`, { size: 11, serif: true, hue: 'ink-soft' });
});
