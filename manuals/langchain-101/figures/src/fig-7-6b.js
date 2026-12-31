'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, load } = require('../../../_shared/chart.js');

const data = load(path.join(__dirname, '../../capture/lab/summary/tracing-mac-real.json'));
const order = [
  ['ok-flush', ['ok', 'flush'], 'olive'],
  ['slow-flush', ['slow', 'flush'], 'olive'],
  ['slow-fg', ['slow', 'bg apagado'], 'olive'],
  ['slow', ['slow'], 'olive'],
  ['e500', ['devuelve', '500'], 'rose'],
  ['down', ['down'], 'rose'],
  ['hang', ['se cuelga'], 'rose'],
];
const row = key => data.failures[key];

module.exports = figure('fig-7-6b', {
  height: 414,
  title: 'Segundos de la última ejecución a la salida del proceso, por endpoint',
  desc: `Un gráfico de puntos del tiempo de la última ejecución de agente a la salida del proceso en el Mac, un proceso de 50 ejecuciones de agente de Qwen3 4B por condición de endpoint. Con wait_for_all_tracers al final: ${row('ok-flush').exit_lag_s} s contra un endpoint que funciona y ${row('slow-flush').exit_lag_s} s contra uno lento. Sin él: slow ${row('slow').exit_lag_s} s, slow con callbacks en background apagados ${row('slow-fg').exit_lag_s} s, un endpoint que devuelve 500 ${row('e500').exit_lag_s} s, un endpoint caído ${row('down').exit_lag_s} s con ${row('down').runs_received} de ${row('down').runs_expected} ejecuciones recibidas, y un endpoint que se cuelga seguía vivo 208 s después de su última run y fue matado a los 300 s con ${row('hang').runs_received} de ${row('hang').runs_expected} ejecuciones recibidas. Cada ejecución de agente devolvió su respuesta en cada condición.`,
}, f => {
  const c = chart(f, { x: 70, y: 52, w: 540, h: 230, xDomain: [0, 7], yDomain: [0, 20], yTicks: [0, 5, 10, 15, 20], yLabel: 'segundos de la última run a la salida' });
  order.forEach(([key, label, hue], i) => {
    const cx = c.px(i + 0.5);
    const r = row(key);
    const got = `${r.runs_received}/${r.runs_expected}`;
    if (key === 'hang') {
      f.arrow([cx, c.py(12)], [cx, c.py(20) - 8], { style: 'fail' });
      f.text(cx, c.py(20) - 14, 'matado', { size: 11, anchor: 'middle', hue });
      f.text(cx, c.py(10.8), got, { size: 11, anchor: 'middle', hue, knock: true });
      f.text(cx, c.py(9.2), `at ${row('hang').exit.split(' at ')[1]}`, { size: 11, anchor: 'middle', hue, knock: true });
    } else {
      f.dot(cx, c.py(r.exit_lag_s), { hue, r: 3.4 });
      f.text(cx, c.py(r.exit_lag_s) - 10, `${r.exit_lag_s} s`, { size: 11, anchor: 'middle', hue, knock: true });
      f.text(cx, c.py(r.exit_lag_s) - 24, got, { size: 11, anchor: 'middle', hue: 'ink-soft', knock: true });
    }
    label.forEach((line, k) => f.text(cx, 300 + k * 14, line, { size: 11, anchor: 'middle', hue: 'ink-soft' }));
  });
  f.text(70, 344, 'Cada punto es un proceso de 50 ejecuciones de agente, 350 con trace en total.', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(70, 362, 'La fracción sobre un punto son las ejecuciones con trace que llegaron al endpoint.', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(70, 380, 'flush: wait_for_all_tracers() después de la última ejecución. bg apagado:', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(70, 398, 'LANGCHAIN_CALLBACKS_BACKGROUND=false. Las 50 ejecuciones respondieron en cada proceso.', { size: 11, serif: true, hue: 'ink-soft' });
});
