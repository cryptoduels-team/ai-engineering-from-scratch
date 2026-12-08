'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, load } = require('../../../_shared/chart.js');

const lab = path.join(__dirname, '../../capture/lab/summary');
const scale = load(path.join(lab, 'scale-x86.json'));
const again = load(path.join(lab, 'bursts-one-node-x86.json'));
const series = [{ levels: scale.bursts, hue: 'violet' }, { levels: again.bursts, hue: 'teal' }];
const slots = series.flatMap(({ levels, hue }) => levels.map(level => ({ level, hue })));
const rates = slots.filter(slot => slot.level.at_one_time >= 50).flatMap(slot => slot.level.per_second_each_burst);
const ten = scale.bursts.find(level => level.at_one_time === 10);
const top = again.bursts[again.bursts.length - 1];
const hung = again.hung_requests.hung.length;
const last = slots.length - 1;

module.exports = figure('fig-4-5b', {
  height: 384,
  title: 'Resumes a la vez en un node: el tiempo de cada petición, y el rate',
  desc: `Dos paneles para bursts de 1 a 300 resumes a la vez en un node con ${scale.pool.node_cpus} vCPU, en dos runs. La primera run tenía 200 workers y tres bursts de cada tamaño de 1 a 150. La segunda run tenía 300 workers y bursts de 150, 200 y 300. La más lenta de 10 tomó ${Math.max(...ten.max_seconds_each_burst).toFixed(2)} s. A 300 a la vez la mediana fue de ${Math.min(...top.median_seconds_each_burst).toFixed(1)} a ${Math.max(...top.median_seconds_each_burst).toFixed(1)} s. Desde 50 hacia arriba el node terminó ${Math.min(...rates).toFixed(0)} a ${Math.max(...rates).toFixed(0)} resumes por segundo. ${hung} requests de la segunda run no recibieron respuesta en 90 s y no se dibujan.`,
}, f => {
  f.path('M22 23 L34 13', { hue: 'ink-soft', head: false, width: 1.3, packet: false });
  f.text(42, 22, 'un burst, sus requests de la primera a la última respuesta', { size: 11, hue: 'ink-soft' });
  f.rule(410, 18, 434, 18, { hue: 'ink-soft', dash: 'dashed' });
  f.text(442, 22, '0.5 s, del sitio del proyecto', { size: 11, hue: 'ink-soft' });
  f.dot(26, 44, { hue: 'violet', r: 3 });
  f.text(36, 48, 'primera run: 200 workers, 1 o 2 conexiones', { size: 11, hue: 'violet' });
  f.dot(330, 44, { hue: 'teal', r: 3 });
  f.text(340, 48, 'segunda run: 300 workers, 1 conexión cada uno', { size: 11, hue: 'teal' });

  const left = chart(f, { x: 46, y: 96, w: 340, h: 232, xDomain: [-0.5, last + 0.5], yDomain: [0, 10], xTicks: slots.map((_, index) => index), yTicks: [0, 0.5, 2, 4, 6, 8, 10], xFormat: index => String(slots[index].level.at_one_time), yLabel: 'segundos hasta la respuesta, cada request' });
  f.rule(left.px(-0.5), left.py(0.5), left.px(last + 0.5), left.py(0.5), { hue: 'ink-soft', dash: 'dashed' });
  slots.forEach(({ level, hue }, index) => {
    const centre = (level.runs.length - 1) / 2;
    level.runs.forEach((run, rep) => {
      const all = run.request_seconds;
      const times = all.length > 31 ? Array.from({ length: 31 }, (_, k) => all[Math.round((k / 30) * (all.length - 1))]) : all;
      const x = n => left.px(index) + (rep - centre) * 12 + (times.length > 1 ? (n / (times.length - 1) - 0.5) * 9 : 0);
      if (times.length === 1) f.dot(x(0), left.py(times[0]), { hue, r: 1.6 });
      else f.path(times.map((seconds, n) => `${n ? 'L' : 'M'}${x(n).toFixed(1)} ${left.py(seconds).toFixed(1)}`).join(' '), { hue, head: false, width: 1.3, packet: false });
    });
  });

  const right = chart(f, { x: 436, y: 96, w: 180, h: 232, xScale: 'log10', xDomain: [0.7, 450], yDomain: [0, 50], xTicks: [1, 10, 100, 300], yTicks: [0, 10, 20, 30, 40, 50], yLabel: 'resumes terminados por segundo' });
  series.forEach(({ levels, hue }, side) => {
    levels.forEach(level => level.per_second_each_burst.forEach(rate => f.dot(right.px(level.at_one_time) + (side ? 3 : -3), right.py(rate), { hue, r: 2.2 })));
    right.series(levels.map(level => [level.at_one_time, level.per_second_each_burst.slice().sort((a, b) => a - b)[Math.floor(level.per_second_each_burst.length / 2)]]), { hue, dots: false, width: 1.6 });
  });
  f.text(right.px(2), right.py(47), `${Math.min(...rates).toFixed(0)} a ${Math.max(...rates).toFixed(0)} por segundo`, { size: 11, serif: true, hue: 'ink' });
  f.text(right.px(2), right.py(47) + 14, 'desde 50 a la vez', { size: 11, serif: true, hue: 'ink' });

  f.text(320, 372, 'resumes mandados a la vez, a actores que cada uno tiene un snapshot en el node', { size: 11.5, serif: true, anchor: 'middle', hue: 'ink-soft' });
});
