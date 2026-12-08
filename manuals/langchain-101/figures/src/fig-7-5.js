'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, load } = require('../../../_shared/chart.js');

const data = load(path.join(__dirname, '../../capture/lab/summary/demos-mac.json')).deep_agent;
const hue = { main: 'blue', editor: 'indigo' };
const total = agent => data.totals[agent].input_tokens;

module.exports = figure('fig-7-5', {
  height: 380,
  title: 'Prompt tokens de cada model call del deep agent',
  desc: `Un gráfico de puntos de los prompt tokens de las ${data.calls.length} model calls de una run de deep agent en el Mac con Qwen3 8B. El agent principal hizo ${data.totals.main.calls} calls de ${data.calls.filter(c => c.agent === 'main').map(c => c.input_tokens).join(', ')} tokens, ${total('main')} en total, con ${data.calls[0].tools} tools ligadas. El subagent editor hizo ${data.totals.editor.calls} calls de ${data.calls.filter(c => c.agent === 'editor').map(c => c.input_tokens).join(' y ')} tokens, ${total('editor')} en total, con ${data.calls.find(c => c.agent === 'editor').tools} tools ligadas.`,
}, f => {
  const c = chart(f, { x: 70, y: 56, w: 540, h: 220, xDomain: [0.5, 7.5], yDomain: [0, 5000], xTicks: [1, 2, 3, 4, 5, 6, 7], yTicks: [0, 1000, 2000, 3000, 4000, 5000], yLabel: 'prompt tokens de la call', xLabel: 'model call, en el orden de la run' });
  data.calls.forEach(call => {
    f.dot(c.px(call.n), c.py(call.input_tokens), { hue: hue[call.agent], r: 4 });
    f.text(c.px(call.n), c.py(call.input_tokens) - 10, String(call.input_tokens), { size: 11, anchor: 'middle', hue: hue[call.agent], knock: true });
    f.text(c.px(call.n), c.py(0) - 8, call.tool_calls[0] || 'respuesta', { size: 11, anchor: 'middle', hue: 'ink-soft', knock: true });
  });
  f.text(c.px(1.2), c.py(4700), `agent principal: ${data.totals.main.calls} calls, ${total('main')} tokens`, { size: 11.5, hue: 'blue', weight: 700 });
  f.text(c.px(3.6), c.py(1250), `subagent editor: ${data.totals.editor.calls} calls, ${total('editor')} tokens`, { size: 11.5, hue: 'indigo', weight: 700 });
  f.text(70, 334, 'La etiqueta en el eje es la tool que pidió la call.', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(70, 352, `Las calls 4 y 5 corrieron dentro de la tool task, con ${data.calls[3].tools} tools en lugar de ${data.calls[0].tools}.`, { size: 11, serif: true, hue: 'ink-soft' });
});
