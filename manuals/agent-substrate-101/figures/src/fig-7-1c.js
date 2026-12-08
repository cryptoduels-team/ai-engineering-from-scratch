'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, load } = require('../../../_shared/chart.js');

const data = load(path.join(__dirname, '../../capture/lab/summary/kagent-turns-x86.json'));
const alone = data.client_seconds['A-spaced'].median;
const eight = data.runs.client_seconds['parallel-P8'].slice().sort((a, b) => a - b);
const many = data.runs.client_seconds['parallel-P24'].slice().sort((a, b) => a - b);
const full = Math.max(...data.parallel_workers.map(sample => sample.actors));
const capacity = data.parallel_workers[0].cpu_capacity_millicores / 1000;
const TOP = 44;
const HEIGHT = 216;
const yTicks = [0, 2, 4, 6, 8];

module.exports = figure('fig-7-1c', {
  height: 334,
  title: 'Turnos kagent en paralelo sobre un worker que retiene 16 actores',
  desc: `Segundos en el client por cada turno de dos pruebas en un worker pod, ordenados del más rápido al más lento. Ocho turnos que empezaron juntos tomaron ${eight[0].toFixed(2)} a ${eight[7].toFixed(2)} segundos. De 24 turnos que empezaron juntos, los primeros 16 tomaron ${many[0].toFixed(2)} a ${many[15].toFixed(2)} segundos y los últimos 8 tomaron ${many[16].toFixed(2)} a ${many[23].toFixed(2)} segundos, porque el worker corrió como máximo ${full} actores. Un turno solo tomó ${alone.toFixed(2)} segundos.`,
}, f => {
  const left = chart(f, { x: 56, y: TOP, w: 150, h: HEIGHT, xDomain: [0.25, 8.75], yDomain: [0, 9], xTicks: [1, 8], yTicks, xLabel: '8 turnos a la vez', yLabel: 'segundos en el client, por turno' });
  const right = chart(f, { x: 262, y: TOP, w: 352, h: HEIGHT, xDomain: [0.25, 24.75], yDomain: [0, 9], xTicks: [1, 8, 16, 24], yTicks, xLabel: '24 turnos a la vez, ordenados por tiempo' });

  f.rect(right.px(16.5), TOP, right.px(24.75) - right.px(16.5), HEIGHT, { hue: 'violet', stroke: 'none' });
  f.rule(right.px(16.5), TOP, right.px(16.5), TOP + HEIGHT, { hue: 'violet', dash: 'dashed' });
  f.text(right.px(16.5) - 6, TOP + 14, `${full} actores corren: ${capacity} de ${capacity} CPU reservada`, { size: 11, serif: true, anchor: 'end', hue: 'violet' });
  f.text(right.px(16.5) + 6, TOP + 14, '8 turnos esperan', { size: 11, serif: true, hue: 'violet' });
  f.rule(left.px(0.25), left.py(alone), left.px(8.75), left.py(alone), { hue: 'plum', dash: 'dashed' });
  f.rule(right.px(0.25), right.py(alone), right.px(24.75), right.py(alone), { hue: 'plum', dash: 'dashed' });
  f.text(right.px(0.25) + 8, right.py(alone) + 15, `un turno solo: ${alone.toFixed(2)} s`, { size: 11, serif: true, hue: 'plum' });

  eight.forEach((value, index) => f.dot(left.px(index + 1), left.py(value), { hue: 'plum', r: 3 }));
  many.forEach((value, index) => f.dot(right.px(index + 1), right.py(value), { hue: 'plum', r: 3 }));

  f.text(left.px(8) + 6, left.py(eight[7]) + 24, `${eight[7].toFixed(2)} s`, { size: 11.5, weight: 700, anchor: 'end', hue: 'plum' });
  f.text(right.px(16), right.py(many[15]) + 24, `${many[15].toFixed(2)} s`, { size: 11.5, weight: 700, anchor: 'end', hue: 'plum' });
  f.text(right.px(24) + 4, right.py(many[23]) + 24, `${many[23].toFixed(2)} s`, { size: 11.5, weight: 700, anchor: 'end', hue: 'plum' });
  f.text(56, 322, 'un punto: un turno, con un mock model. Los 32 turnos se completaron.', { size: 11, serif: true, hue: 'ink-soft' });
});
