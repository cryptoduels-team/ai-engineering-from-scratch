'use strict';

const path = require('path');
const { figure, color } = require('../../../_shared/figkit.js');
const { chart, load } = require('../../../_shared/chart.js');

const restore = load(path.join(__dirname, '../../capture/lab/summary/restore-limit-x86.json'));
const alone = restore.single_restores.worker_restore_seconds;
const bursts = restore.bursts;
const columns = [{ label: 'solo', seconds: alone.runs, hue: 'green' }, ...bursts.map((burst, index) => ({ label: `burst ${index + 1}`, seconds: burst.worker_restore_seconds, hue: 'violet', burst }))];
const medians = bursts.map(burst => burst.worker_restore_seconds_median);
const flight = bursts.map(burst => burst.in_flight_median);
const rates = bursts.map(burst => burst.restores_per_second);
const sizes = bursts.map(burst => burst.restores);

module.exports = figure('fig-4-5c', {
  height: 368,
  title: 'El restore del worker de cada actor, solo y dentro de un burst',
  desc: `Un punto por cada uno de los ${alone.n + sizes.reduce((sum, size) => sum + size, 0)} restores que atelet registró en un node con ${restore.node_cpus} vCPU. Solo, el restore dentro del worker tomó una mediana de ${alone.median.toFixed(2)} s en ${alone.n} restores. Dentro de ${bursts.length} bursts de ${Math.min(...sizes)} a ${Math.max(...sizes)} restores, una mediana de ${Math.min(...flight)} a ${Math.max(...flight)} corrió al mismo tiempo, y el restore mediano tomó ${Math.min(...medians).toFixed(1)} a ${Math.max(...medians).toFixed(1)} s. Cada burst terminó ${Math.min(...rates).toFixed(0)} a ${Math.max(...rates).toFixed(0)} restores por segundo.`,
}, f => {
  f.rule(22, 18, 34, 18, { hue: 'violet', width: 2.4 });
  f.text(40, 22, 'un burst: mediana, caja del medio, línea de 5 a 95 por ciento', { size: 11, hue: 'violet' });

  f.dot(26, 40, { hue: 'green', r: 2 });
  f.text(36, 44, 'un restore solo', { size: 11, hue: 'green' });
  f.text(200, 44, 'número sobre un burst: conteo mediano de restores a la vez', { size: 11, hue: 'ink-soft' });

  const plot = chart(f, { x: 50, y: 82, w: 560, h: 236, xDomain: [-0.5, columns.length - 0.5], yDomain: [0, 4], xTicks: columns.map((_, index) => index), yTicks: [0, 0.5, 1, 2, 3, 4], xFormat: index => columns[index].label, yLabel: 'segundos del restore del worker, cada actor' });
  const at = (sorted, q) => sorted[Math.round(q * (sorted.length - 1))];
  columns.forEach(({ seconds, hue, burst }, index) => {
    const cx = plot.px(index);
    if (!burst) {
      seconds.forEach((value, n) => f.dot(cx + (((n * 0.6180339887) % 1) - 0.5) * 30, plot.py(value), { hue, r: 1.6 }));
      return;
    }
    const sorted = seconds.slice().sort((a, b) => a - b);
    f.rule(cx, plot.py(at(sorted, 0.05)), cx, plot.py(at(sorted, 0.95)), { hue, width: 1.2 });
    f.rect(cx - 13, plot.py(at(sorted, 0.75)), 26, plot.py(at(sorted, 0.25)) - plot.py(at(sorted, 0.75)), { fill: color('violet-fill'), stroke: color('violet-ink') });
    f.rule(cx - 13, plot.py(at(sorted, 0.5)), cx + 13, plot.py(at(sorted, 0.5)), { hue, width: 2.4 });
    f.text(cx, plot.py(4) + 12, String(burst.in_flight_median), { size: 11, anchor: 'middle', hue: 'ink' });
  });
  f.text(plot.px(0), plot.py(alone.max) - 22, `${alone.median.toFixed(2)} s`, { size: 11, anchor: 'middle', serif: true, hue: 'green' });

  f.text(330, 356, `bursts de ${Math.min(...sizes)} a ${Math.max(...sizes)} resumes; cada burst terminó ${Math.min(...rates).toFixed(0)} a ${Math.max(...rates).toFixed(0)} restores por segundo`, { size: 11.5, serif: true, anchor: 'middle', hue: 'ink-soft' });
});
