'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, load } = require('../../../_shared/chart.js');

const data = load(path.join(__dirname, '../../capture/lab/summary/tokens-mac.json'));
const tasks = ['trivial', 'tools', 'files'];
const harnesses = [['plain', 'plain', 'olive'], ['create_agent', 'agent', 'blue'], ['deep_agent', 'deep', 'violet']];
const cell = (task, harness) => data.cells[`${task} ${harness}`];

module.exports = figure('fig-7-4', {
  height: 414,
  title: 'Tokens de prompt de cada llamada al modelo, tres harnesses',
  desc: `Un gráfico de puntos de los tokens de prompt de cada llamada al modelo en el Mac con Qwen3 8B, tres ejecuciones de cada tarea y harness. Para la tarea trivial el bucle plano y create_agent enviaron ${cell('trivial', 'plain').prompt_tokens_per_call[0][0]} tokens y Deep Agents envió ${cell('trivial', 'deep_agent').prompt_tokens_per_call[0][0]}. Para la tarea de herramientas las llamadas fueron ${cell('tools', 'plain').prompt_tokens_per_call[0].join(' y ')} contra ${cell('tools', 'deep_agent').prompt_tokens_per_call[0].join(' y ')}. Para la tarea de archivos fueron ${cell('files', 'plain').prompt_tokens_per_call[0].join(', ')} contra ${cell('files', 'deep_agent').prompt_tokens_per_call[0].join(', ')}. create_agent envió el mismo conteo que el bucle plano en cada llamada.`,
}, f => {
  const c = chart(f, { x: 70, y: 56, w: 540, h: 250, xDomain: [0, 12], yDomain: [0, 2600], yTicks: [0, 500, 1000, 1500, 2000, 2500], yLabel: 'tokens de prompt por llamada al modelo' });
  tasks.forEach((task, t) => {
    const base = t * 4;
    f.kicker(c.px(base + 2), 22, task, { anchor: 'middle' });
    if (t) f.rule(c.px(base), 56, c.px(base), 306, { hue: 'ink-mute', dash: 'dashed' });
    harnesses.forEach(([key, short, hue], h) => {
      const slot = base + 1 + h;
      const runs = cell(task, key).prompt_tokens_per_call;
      runs.forEach((calls, run) => calls.forEach((tokens, i) => f.dot(c.px(slot) + (i - (calls.length - 1) / 2) * 9, c.py(tokens), { hue, r: 2.4 + run * 0.6 })));
      const total = cell(task, key).prompt_tokens_total[0];
      const top = Math.max(...runs[0]);
      f.text(c.px(slot), c.py(top) - 9, String(total), { size: 11, anchor: 'middle', hue, knock: true });
      f.text(c.px(slot), 324, short, { size: 11, anchor: 'middle', hue: 'ink-soft' });
    });
  });
  f.text(70, 350, 'Cada punto es una llamada al modelo. Las llamadas de una ejecución están lado con lado.', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(70, 368, 'Las tres ejecuciones de una celda se traslapan, porque cada repetición envió el mismo conteo.', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(70, 386, 'El número sobre una celda es el total de prompt de una ejecución.', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(70, 404, 'plain: un bucle de ollama. agent: create_agent. deep: create_deep_agent.', { size: 11, serif: true, hue: 'ink-soft' });
});
