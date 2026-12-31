'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, load } = require('../../../_shared/chart.js');

const data = load(path.join(__dirname, '../../capture/lab/summary/tracing-mac-real.json'));
const il = data.interleave;
const conditions = [['off', 'tracing apagado', 'grey'], ['on', 'tracing activo', 'olive']];

module.exports = figure('fig-7-6', {
  height: 366,
  title: 'Tiempo fuera del modelo de una ejecución de agente con tracing apagado y encendido',
  desc: `Milisegundos fuera del modelo por ejecución de agente de Qwen3 4B en el Mac, ${il.off.n} ejecuciones por condición, intercaladas en un proceso. Medianas: off ${il.off.non_model_ms_median} ms, on ${il.on.non_model_ms_median} ms, ${il.paired_on_minus_off_ms_median} ms más en pares de ejecuciones. La ejecución mediana tomó ${il.on.wall_ms_median} ms con tracing activo.`,
}, f => {
  const c = chart(f, { x: 70, y: 40, w: 540, h: 250, xDomain: [0, 2], yDomain: [0, 60], yTicks: [0, 10, 20, 30, 40, 50, 60], yLabel: 'milisegundos fuera del modelo' });
  conditions.forEach(([key, label, hue], i) => {
    const cx = c.px(i + 0.5);
    il[key].non_model_ms.forEach((v, j) => f.dot(Math.round(cx + ((j * 37) % 61 - 30) * 2.6), Math.round(c.py(v)), { hue, r: 2 }));
    const med = il[key].non_model_ms_median;
    f.rule(cx - 92, c.py(med), cx + 92, c.py(med), { hue: 'ink', width: 2 });
    f.text(cx + 96, c.py(med) + 4, `${med} ms`, { size: 11, hue: 'ink', knock: true });
    f.text(cx, 308, label, { size: 11, anchor: 'middle', hue: 'ink-soft' });
  });
  f.text(70, 336, `Cada punto es una ejecución de agente de las 7 con trace, ${il.off.n} por grupo. La línea es la mediana.`, { size: 11, serif: true, hue: 'ink-soft' });
  f.text(70, 354, `Sin dibujar: las dos primeras ejecuciones. La primera gastó ${il.first_run_non_model_ms} ms fuera del modelo.`, { size: 11, serif: true, hue: 'ink-soft' });
});
