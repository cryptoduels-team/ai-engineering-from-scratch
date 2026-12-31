'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const data = load(path.join(__dirname, '../../capture/lab/summary/concurrency-x86-real.json'));
const levels = [1, 4, 16, 64];
const setups = [
  { config: 'single', hue: 'olive', name: 'una conexión', dash: 'dashed' },
  { config: 'pool20', hue: 'teal', name: 'pool de 20' },
];
const reps = (config, n, key) => data.cells[`${config} ${n}`].reps.map(rep => rep[key]);
const mean = values => values.reduce((a, b) => a + b, 0) / values.length;
const list = (config, n, key, digits) => reps(config, n, key).map(value => value.toFixed(digits)).join(' and ');

function panel(f, c, key) {
  setups.forEach(setup => {
    c.series(levels.map(n => [n, mean(reps(setup.config, n, key))]), { hue: setup.hue, dash: setup.dash, dots: false });
    levels.forEach(n => reps(setup.config, n, key).forEach((value, j) => f.dot(c.px(n) + (setup.config === 'single' ? -3 : 3) + (j ? 1.5 : -1.5), c.py(value), { hue: setup.hue, r: 3 })));
  });
}

module.exports = figure('fig-5-2b', {
  height: 370,
  title: 'Ejecuciones por segundo y p99 de escritura de checkpoint en un AsyncPostgresSaver, por threads',
  desc: `Dos gráficos de puntos contra threads simultáneos, 1, 4, 16 y 64, en escala log, dos ejecuciones por punto, en el guest servidor x86 con Qwen3 4B en CPU. Izquierda: ejecuciones por segundo. Una conexión da ${list('single', 1, 'runs_per_s', 2)} en 1 thread y ${list('single', 64, 'runs_per_s', 2)} en 64. Un pool de 20 da ${list('pool20', 1, 'runs_per_s', 2)} en 1 thread y ${list('pool20', 64, 'runs_per_s', 2)} en 64. Derecha: el p99 de aput en ms, en escala log. En 64 threads son ${list('single', 64, 'aput_p99_ms', 0)} ms con una conexión y ${list('pool20', 64, 'aput_p99_ms', 0)} ms con el pool.`,
}, f => {
  const left = chart(f, { x: 60, y: 40, w: 220, h: 230, xScale: 'log2', xDomain: [0.8, 80], yDomain: [0, 0.3], xTicks: levels, yTicks: [0, 0.1, 0.2, 0.3], yLabel: 'ejecuciones por segundo', xLabel: 'threads simultáneos' });
  panel(f, left, 'runs_per_s');
  const right = chart(f, { x: 380, y: 40, w: 220, h: 230, xScale: 'log2', yScale: 'log10', xDomain: [0.8, 80], yDomain: [1, 1000], xTicks: levels, yTicks: [1, 10, 100, 1000], yLabel: 'aput p99, ms', xLabel: 'threads simultáneos' });
  panel(f, right, 'aput_p99_ms');
  legend(f, setups, 60, 318);
  f.text(60, 344, `Cada punto es una ejecución. Las ${data.runs_right_total} de ${data.runs_total} ejecuciones respondieron bien, con ${data.errors_total} errores.`, { size: 11, serif: true, hue: 'ink-soft' });
  f.text(60, 360, 'El p99 se mide en el cliente, así que incluye la espera del bucle de eventos.', { size: 11, serif: true, hue: 'ink-soft' });
});
