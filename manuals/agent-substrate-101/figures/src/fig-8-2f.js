'use strict';

const path = require('path');
const { figure, color } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const drain = load(path.join(__dirname, '../../capture/lab/summary/node-drain-x86.json'));
const names = {
  a: ['RUNNING,', 'una request por segundo'],
  b: ['suspendido con --mode sync,', 'sin request durante el drain'],
  b2: ['suspendido con --mode sync,', 'requests desde los 2 s tras el drain'],
  c: ['suspendido, modo default,', 'snapshot más nuevo aún PENDING'],
  d: ['RUNNING,', 'una request de 120 s abierta'],
};
const LEFT = 188;
const RIGHT = 460;
const FIRST = -5;
const LAST = 70;
const px = t => LEFT + (Math.min(Math.max(t, FIRST), LAST) - FIRST) * (RIGHT - LEFT) / (LAST - FIRST);
const TOP = 52;
const STEP = 50;

function outcome(item) {
  if (item.revert) return [`${item.failed_after_drain} de ${item.requests_after_drain} fallaron`, `revert, 200 tras ${item.revert.seconds_to_first_ok} s`];
  return [`${item.ok_after_drain} de ${item.requests_after_drain} regresaron 200`, `primera respuesta en ${item.first_ok_seconds.toFixed(2)} s`];
}

module.exports = figure('fig-8-2f', {
  height: TOP + STEP * drain.cases.length + 62,
  title: 'Cinco drains de un worker node, petición por petición',
  desc: `Cinco filas, una por cada estado del actor en el momento de un kubectl drain. Los dos actores que estaban RUNNING fallaron cada request tras el drain hasta un revert que mandamos, ${drain.cases[0].failed_after_drain} de ${drain.cases[0].requests_after_drain} y ${drain.cases[4].failed_after_drain} de ${drain.cases[4].requests_after_drain} requests. Los tres actores suspendidos regresaron 200 en su primera request tras el drain sin ningún comando, en el otro node.`,
}, f => {
  f.rect(20, 14, 4, 10, { fill: color('green-ink'), stroke: 'none' });
  f.text(30, 23, 'una petición, 200', { size: 11, hue: 'ink-soft' });
  f.rect(150, 14, 4, 10, { fill: color('rose-ink'), stroke: 'none' });
  f.text(160, 23, 'una petición, falló', { size: 11, hue: 'ink-soft' });
  f.rule(298, 12, 298, 26, { hue: 'ink', dash: 'dashed' });
  f.text(306, 23, 'el revert que mandamos', { size: 11, hue: 'ink-soft' });
  f.rect(470, 14, 12, 10, { hue: 'grey', stroke: 'none' });
  f.text(488, 23, 'runs de kubectl drain', { size: 11, hue: 'ink-soft' });

  drain.cases.forEach((item, index) => {
    const y = TOP + index * STEP;
    const [first, second] = names[item.case];
    f.text(20, y + 12, first, { size: 11.5, serif: true, hue: 'ink' });
    f.text(20, y + 27, second, { size: 11.5, serif: true, hue: 'ink-soft' });
    f.rule(px(FIRST), y + 30, px(LAST), y + 30, { hue: 'ink-soft' });
    f.rect(px(0), y + 2, px(item.drain_returned_seconds) - px(0), 28, { hue: 'grey', stroke: 'none' });
    const flight = item.request_in_flight;
    if (flight) f.rect(px(flight.sent_t), y + 20, px(flight.returned_t) - px(flight.sent_t), 6, { fill: color('rose-ink'), stroke: 'none' });
    for (const probe of item.probes) {
      if (probe.t > LAST) continue;
      f.rect(px(probe.t) - 1.5, y + 6, 3, 14, { fill: color(probe.code === '200' ? 'green-ink' : 'rose-ink'), stroke: 'none' });
    }
    if (item.revert) f.rule(px(item.revert.t), y - 2, px(item.revert.t), y + 34, { hue: 'ink', dash: 'dashed' });
    const [head, tail] = outcome(item);
    f.text(RIGHT + 12, y + 12, head, { size: 11, weight: 700, hue: item.revert ? 'rose' : 'green' });
    f.text(RIGHT + 12, y + 27, tail, { size: 11, serif: true, hue: 'ink-soft' });
  });

  const axis = TOP + drain.cases.length * STEP + 6;
  f.rule(px(FIRST), axis, px(LAST), axis, { hue: 'ink' });
  for (const t of [0, 10, 20, 30, 40, 50, 60, 70]) {
    f.rule(px(t), axis - 4, px(t), axis + 4, { hue: 'ink' });
    f.text(px(t), axis + 18, `${t} s`, { size: 11, anchor: 'middle', hue: 'ink-soft' });
  }
  f.text((px(FIRST) + px(LAST)) / 2, axis + 38, 'segundos desde el comando drain', { size: 11.5, serif: true, anchor: 'middle', hue: 'ink-soft' });
});
