'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, load } = require('../../../_shared/chart.js');

const data = load(path.join(__dirname, '../../capture/lab/summary/streaming-mac-real.json'));
const text = data.phases.text.variants;
const rows = [
  ['plain_openai', 'loop plain de openai', 'grey'],
  ['chatopenai_stream', 'ChatOpenAI.stream', 'blue'],
  ['agent_messages', 'mode messages', 'indigo'],
  ['agent_messages_updates', 'messages y updates', 'indigo'],
  ['astream_events_v2', 'astream_events v2', 'indigo'],
  ['stream_events_v3', 'v3, loop de docs', 'indigo'],
  ['stream_events_v3_raw', 'v3, eventos crudos', 'indigo'],
  ['astream_events_v3', 'async v3, loop de texto', 'indigo'],
  ['astream_events_v3_gather', 'async v3, lee reasoning', 'rose'],
];
const fmt = v => (v >= 100 ? String(Math.round(v)) : String(v));

module.exports = figure('fig-5-1c', {
  height: 420,
  title: 'Retardo de entrega del primer token de cada ejecución, por API de stream',
  desc: `Un gráfico de puntos en escala log del tiempo entre cuando el proxy pasa el primer token de Qwen3 4B y cuando el consumidor lo ve, en el Mac, ${text.plain_openai.n} ejecuciones por API. Medianas: plain openai ${text.plain_openai.first_delay_ms_median} ms, ChatOpenAI ${text.chatopenai_stream.first_delay_ms_median} ms, modo messages ${text.agent_messages.first_delay_ms_median} ms, bucle v3 de docs ${text.stream_events_v3.first_delay_ms_median} ms, y el consumidor async v3 que lee reasoning primero ${text.astream_events_v3_gather.first_delay_ms_median} ms.`,
}, f => {
  const c = chart(f, { x: 196, y: 40, w: 352, h: 288, xScale: 'log10', yDomain: [0, 9], xDomain: [0.1, 10000], xTicks: [0.1, 1, 10, 100, 1000, 10000], xFormat: String, xLabel: 'milisegundos del envío al consumidor, escala log' });
  f.text(20, 28, 'API de stream', { size: 11.5, serif: true, hue: 'ink-soft' });
  f.text(630, 28, 'mediana', { size: 11.5, serif: true, hue: 'ink-soft', anchor: 'end' });
  rows.forEach(([key, label, hue], i) => {
    const cy = c.py(8.5 - i);
    const entry = text[key];
    const d = entry.first_delay_ms.map((v, j) => `M${Math.round(c.px(v)) - 2} ${Math.round(cy + ((j * 37) % 13 - 6) * 1.4)}a2 2 0 1 0 4 0a2 2 0 1 0-4 0`).join('');
    f.mark(d, { hue });
    const mx = c.px(entry.first_delay_ms_median);
    f.rule(mx, cy - 13, mx, cy + 13, { hue: 'ink', width: 2 });
    f.text(20, cy + 4, label, { size: 11, hue: hue === 'rose' ? 'rose' : 'ink' });
    f.text(630, cy + 4, `${fmt(entry.first_delay_ms_median)} ms`, { size: 11, hue: hue === 'rose' ? 'rose' : 'ink', anchor: 'end', weight: 700 });
  });
  f.text(20, 392, `Cada punto es una ejecución de 80 tokens de Qwen3 4B, ${text.plain_openai.n} por API. La marca alta es la mediana.`, { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 408, 'La fila rosa itera sobre message.reasoning antes de message.text, así el texto espera al final.', { size: 11, serif: true, hue: 'ink-soft' });
});
