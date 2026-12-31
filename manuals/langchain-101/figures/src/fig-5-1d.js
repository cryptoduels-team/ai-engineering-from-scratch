'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, load } = require('../../../_shared/chart.js');

const data = load(path.join(__dirname, '../../capture/lab/summary/streaming-mac-real.json'));
const live = data.timeline.astream_events_v3;
const batched = data.timeline.astream_events_v3_gather;
const last = run => run.tokens[run.tokens.length - 1];
const tracks = [
  [live, 0, 'el modelo envía', 'olive', 'solo loop de texto'],
  [live, 1, 'el consumidor ve', 'indigo', ''],
  [batched, 0, 'el modelo envía', 'olive', 'reasoning, luego texto'],
  [batched, 1, 'el consumidor ve', 'rose', ''],
];

module.exports = figure('fig-5-1d', {
  height: 330,
  title: 'Cuándo se envió y se vio cada token, en dos consumidores async v3',
  desc: `Una línea de tiempo de una ejecución de cada consumidor en el Mac, con ${live.tokens.length} tokens de Qwen3 4B. En el bucle de texto, cada token se ve dentro de unos pocos milisegundos del envío, desde ${live.tokens[0][1]} ms hasta ${last(live)[1]} ms después de que empieza la ejecución. En el bucle que lee reasoning primero, el modelo envía desde ${batched.tokens[0][0]} ms hasta ${last(batched)[0]} ms, y el consumidor ve los ${batched.tokens.length} tokens en ${batched.tokens[0][1]} a ${last(batched)[1]} ms.`,
}, f => {
  const c = chart(f, { x: 214, y: 44, w: 396, h: 200, xDomain: [0, 4500], yDomain: [0, 4], xTicks: [0, 1000, 2000, 3000, 4000], xFormat: String, xLabel: 'milisegundos desde que empezó la run' });
  tracks.forEach(([run, column, label, hue, group], i) => {
    const cy = c.py(3.5 - i);
    if (group) f.text(20, cy - 18, group, { size: 11.5, weight: 700, hue: 'ink' });
    f.text(20, cy + 4, label, { size: 11, hue: 'ink-soft' });
    const d = run.tokens.map(token => `M${(c.px(token[column]) - 1).toFixed(1)} ${cy - 10}h2v20h-2z`).join('');
    f.mark(d, { hue });
  });
  const seen = batched.tokens[0][1];
  f.text(c.px(seen) - 8, c.py(0.5) + 4, `los ${batched.tokens.length} en ${Math.round(seen)} ms`, { size: 11, hue: 'rose', anchor: 'end', weight: 700, knock: true });
  f.text(20, 298, `Cada tick es uno de los ${live.tokens.length} tokens de una ejecución. Los ticks oliva son envíos de Qwen3 4B en Ollama.`, { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 314, 'Los otros son los momentos en que el consumidor vio un token. El bucle inferior ve el texto al final.', { size: 11, serif: true, hue: 'ink-soft' });
});
