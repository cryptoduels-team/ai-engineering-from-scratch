'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, load } = require('../../../_shared/chart.js');

const runs = load(path.join(__dirname, '../../capture/lab/summary/cpu-limit-x86.json'));
const of = threads => runs.points.filter(point => point.threads === threads);
const single = of(1);
const four = of(4);
const at = (points, x) => points.find(point => point.x === x);
const two = value => value.toFixed(2);
const one = value => value.toFixed(1);
const cores = points => points.map(point => `${two(point.host_cores_used.median)} cores a ${point.x}`).join(', ');
const slow = at(single, 250).wall_seconds.median / at(single, 1000).wall_seconds.median;
const seen = runs.seen_inside_the_actor['250'].num_cpu;
const total = runs.points.reduce((sum, point) => sum + point.runs.length, 0);

module.exports = figure('fig-4-1b', {
  height: 340,
  title: 'Cores del host que usó un actor en cuatro límites de CPU',
  desc: `Un gráfico de cores del host usados contra el límite cpuMillicores del template, para una cantidad fija de trabajo en 1 hilo y en 4 hilos, tres runs por punto y ${total} runs en total. Con 1 hilo la mediana fue ${cores(single)} millicores. Con 4 hilos fue ${cores(four)} millicores. Una línea discontinua marca el límite mismo. Los puntos siguen esa línea, y 4 hilos no consiguieron más CPU que 1 hilo por debajo de 2000 millicores. El mismo trabajo tomó ${one(at(single, 250).wall_seconds.median)} segundos a 250 millicores y ${one(at(single, 1000).wall_seconds.median)} segundos a 1000. El programa vio ${seen} CPUs en cada límite.`,
}, f => {
  const c = chart(f, { x: 52, y: 40, w: 400, h: 240, xDomain: [0, 2000], yDomain: [0, 2.2], xTicks: [250, 500, 1000, 2000], xFormat: v => String(v), yTicks: [0, 0.5, 1, 1.5, 2], xLabel: 'resources.limits.cpuMillicores del template', yLabel: 'cores del host usados, desde el cgroup del actor' });
  f.rule(c.px(0), c.py(0), c.px(2000), c.py(2.0), { hue: 'ink-soft', dash: 'dashed' });
  c.series(four.map(point => [point.x, point.host_cores_used.median]), { hue: 'violet', name: '4 hilos', dash: 'dashed', dots: false });
  c.series(single.map(point => [point.x, point.host_cores_used.median]), { hue: 'violet', name: '1 hilo', dots: false });
  for (const point of four) for (const run of point.runs) f.dot(c.px(point.x) + 4, c.py(run.host_cores_used), { hue: 'violet', r: 2.4 });
  for (const point of single) for (const run of point.runs) f.dot(c.px(point.x) - 4, c.py(run.host_cores_used), { hue: 'violet', r: 2.4 });

  const right = c.px(2000) + 14;
  f.text(right, c.py(at(four, 2000).host_cores_used.median) + 4, '4 hilos', { size: 11.5, weight: 700, hue: 'violet' });
  f.text(right, c.py(at(four, 2000).host_cores_used.median) + 19, `${two(at(four, 2000).host_cores_used.median)} cores a 2000`, { size: 11, serif: true, hue: 'ink-soft' });
  f.text(right, c.py(at(single, 2000).host_cores_used.median) + 4, '1 hilo', { size: 11.5, weight: 700, hue: 'violet' });
  f.text(right, c.py(at(single, 2000).host_cores_used.median) + 19, `${two(at(single, 2000).host_cores_used.median)} cores a 2000,`, { size: 11, serif: true, hue: 'ink-soft' });
  f.text(right, c.py(at(single, 2000).host_cores_used.median) + 33, 'un hilo llena un core', { size: 11, serif: true, hue: 'ink-soft' });

  f.text(c.px(1300), c.py(0.25) + 4, 'línea discont. fina: el límite', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(c.px(60), c.py(2.0) + 16, `${two(at(single, 250).host_cores_used.median)}, ${two(at(single, 500).host_cores_used.median)} y ${two(at(single, 1000).host_cores_used.median)} cores a 250, 500 y 1000,`, { size: 11, serif: true, hue: 'violet' });
  f.text(c.px(60), c.py(2.0) + 30, 'con 1 hilo y con 4 hilos', { size: 11, serif: true, hue: 'violet' });
  f.text(c.px(60), c.py(1.5) + 16, `mismo trabajo: ${one(at(single, 250).wall_seconds.median)} s a 250, ${one(at(single, 1000).wall_seconds.median)} s a 1000`, { size: 11, serif: true, hue: 'ink-soft' });
  f.text(c.px(60), c.py(1.5) + 30, `${one(slow)} veces más largo a 250`, { size: 11, serif: true, hue: 'ink-soft' });
  f.text(52, 332, `Cada punto es un run, tres por punto. El programa vio ${seen} CPUs en cada límite.`, { size: 11, serif: true, hue: 'ink-soft' });
});
