'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const drill = load(path.join(__dirname, '../../capture/lab/summary/failure-drill-x86.json'));
const by = n => drill.cases[String(n)].runs[0];
const c1 = by(1);
const c2 = by(2);
const c3 = by(3);
const c4 = by(4);
const c5 = by(5);
const c7 = by(7);

const rows = [
  ['capas de retry', `${c1.requests} requests, ${c1.run_s} s`, 'cada conexión cayó', `${c1.requests_after_fix} requests, ${c1.run_s_after_fix} s`, 'max_retries=0 en el modelo'],
  ['crash tras un cobro', `${c2.charges} cobros`, 'SIGKILL, luego un resume', `${c2.charges_after_fix} con la key`, 'uno por call id del modelo'],
  ['salta la revisión', `corrió ${c3.ran_before_decision} vez, sin decisión`, 'modo batched', `corrió ${c3.ran_after_fix}, 1 interrupt`, 'interrupt_mode per_call'],
  ['sin structured output', `None en ${c4.none_count} de ${c4.runs.length} prompts`, 'ToolStrategy y una tool', 'tu check lanza', 'test de None'],
  ['endpoint de tracing', `sale ${c5.exit_lag_s} s tras la run`, 'una run, nada escucha', `sale ${c5.exit_lag_s_after_fix} s tras la run`, 'probe, luego tracing apagado'],
  ['mismo nombre de tool', '1 tool ligada, sin error', 'la función refunds corrió', 'duplicado encontrado', 'revisa los nombres primero'],
  ['tool calls infinitas', `lanzó en ${c7.model_calls} model calls`, 'recursion_limit 10', `terminó en ${c7.after_fix[1].model_calls} calls`, 'límite de calls 3, recursion 25'],
];

module.exports = figure('fig-8-7', {
  height: 470,
  title: 'Siete fallos del drill, antes y después de cada fix',
  desc: `Una tabla de siete filas, una por caso del failure drill con Qwen3 4B en el guest servidor x86, con el síntoma a la izquierda y el resultado después del fix a la derecha. Capas de retry: ${c1.requests} requests contra ${c1.requests_after_fix}. Un crash tras un cobro: ${c2.charges} cobros contra ${c2.charges_after_fix} con la key, porque el modelo pidió dos cobros. Un middleware que salta la revisión: la tool corrió antes de cualquier decisión, y el modo por call la detuvo. Sin structured output: None sin excepción en ${c4.none_count} de ${c4.runs.length} prompts, y un check que lanza. Un endpoint de tracing caído: sale ${c5.exit_lag_s} s después de la run contra ${c5.exit_lag_s_after_fix} s. El mismo nombre de tool dos veces: una tool ligada sin error. Tool calls infinitas: GraphRecursionError en el límite 10, y un límite de 3 model calls que termina la run después de 3 calls, con el recursion limit subido a 25.`,
}, f => {
  f.kicker(176, 20, 'el síntoma');
  f.kicker(408, 20, 'después del fix');
  rows.forEach(([label, left, leftSub, right, rightSub], i) => {
    const y = 32 + i * 58;
    f.text(20, y + 27, label, { size: 11.5, weight: 700, max: 150 });
    f.box({ x: 176, y, w: 220, h: 46, hue: 'rose', title: left, sub: leftSub, align: 'left', titleSize: 12 });
    f.box({ x: 408, y, w: 212, h: 46, hue: 'teal', title: right, sub: rightSub, align: 'left', titleSize: 12 });
  });
  f.text(20, 452, 'La primera de tres runs de drill.py con Qwen3 4B en Ollama, en el guest servidor x86.', { size: 11, serif: true, hue: 'ink-soft' });
});
