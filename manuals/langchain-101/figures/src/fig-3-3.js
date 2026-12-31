'use strict';

const fs = require('fs');
const path = require('path');
const { figure } = require('../../../_shared/figkit.js');

const out = name => fs.readFileSync(path.join(__dirname, '../../capture/out', name), 'utf8');
const run = out('06-agent-run.txt');
const start = run.indexOf('\n[\n', run.indexOf('"messages"\n]')) + 1;
const final = JSON.parse(run.slice(start, run.indexOf('\n]\n', start) + 2));
const [, ask, answer, reply] = final;
const call = ask.tool_calls[0];
const usage = JSON.parse(/"usage_metadata": (\{[\s\S]*?\})/.exec(out('02-messages.txt'))[1]);
const show = value => (typeof value === 'string' ? JSON.stringify(value) : JSON.stringify(value).replace(/"/g, '').replace(/,/g, ', ').replace(/:/g, ': '));

module.exports = figure('fig-3-3', {
  height: 400,
  title: 'Los campos de un AIMessage y su ToolMessage',
  desc: `Tres tarjetas leídas de una ejecución de agente. La primera es el AIMessage que pide una herramienta: content ${show(ask.content)}, id ${ask.id}, y tool_calls con name ${call.name}, args ${show(call.args)}, e id ${call.id}. La segunda es el ToolMessage que la responde: content ${show(answer.content)}, name ${answer.name}, tool_call_id ${answer.tool_call_id}, y status ${answer.status}. Una línea punteada une el id ${call.id} de la llamada a herramienta con tool_call_id ${answer.tool_call_id}. La tercera, abajo, es el AIMessage final con content ${show(reply.content)} y sin tool_calls, que termina el bucle. La respuesta de un provider real también trae usage_metadata, como ${usage.input_tokens} de entrada y ${usage.output_tokens} de tokens de salida en la captura de mensajes.`,
}, f => {
  const card = (x, y, w, h, hue, title, rows) => {
    f.rect(x, y, w, h, { hue });
    f.text(x + 14, y + 22, title, { size: 13, weight: 700, hue });
    return rows.map(([k, v, strong], i) => {
      const ry = y + 50 + i * 24;
      f.text(x + 14, ry, k, { size: 11.5, hue: 'ink-soft' });
      f.text(x + 128, ry, v, { size: 11.5, weight: strong ? 700 : undefined, hue: strong ? hue : undefined, max: w - 140 });
      return ry;
    });
  };
  f.beat(1);
  const left = card(20, 14, 280, 200, 'plum', 'AIMessage', [['content', show(ask.content)], ['id', ask.id], ['tool_calls', ''], ['  .name', call.name], ['  .args', show(call.args)], ['  .id', call.id, true]]);
  f.beat(2);
  const right = card(340, 14, 280, 200, 'green', answer.type, [['content', show(answer.content)], ['name', answer.name], ['id', answer.id], ['tool_call_id', answer.tool_call_id, true], ['status', answer.status]]);
  f.path(`M${128 + 20 + call.id.length * 6.9 + 6} ${left[5] - 4} L318 ${left[5] - 4} L318 ${right[3] - 4} L339 ${right[3] - 4}`, { style: 'reply' });
  f.text(318, left[5] + 14, 'mismo id', { size: 11, serif: true, anchor: 'middle', hue: 'ink-soft', knock: true });
  f.beat(3);
  f.arrow([400, 214], [400, 241], { style: 'model' });
  f.text(400, 232, 'la siguiente llamada al modelo los lee', { size: 11, serif: true, hue: 'plum' });
  card(20, 242, 600, 112, 'plum', `${reply.type}, la respuesta final`, [['content', show(reply.content)], ['tool_calls', 'ninguno, así el agent se detiene'], ['usage_metadata', `${usage.input_tokens} in, ${usage.output_tokens} out, cuando el provider lo reporta`]]);
  f.beat(0);
  f.text(20, 376, 'La petición de una herramienta está en tool_calls, ya parseada, y su content está vacío.', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 392, 'El ToolMessage repite el id de la llamada a la que responde.', { size: 11, serif: true, hue: 'ink-soft' });
});
