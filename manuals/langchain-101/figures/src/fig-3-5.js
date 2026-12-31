'use strict';

const fs = require('fs');
const path = require('path');
const { figure, color } = require('../../../_shared/figkit.js');

const run = fs.readFileSync(path.join(__dirname, '../../capture/out/06-agent-run.txt'), 'utf8');
const after = heading => run.slice(run.indexOf(heading) + heading.length);
const callText = after('model calls, as the model received them:');
const calls = JSON.parse(callText.slice(0, callText.lastIndexOf(']') + 1));
const finalText = after('## final state');
const start = finalText.indexOf('\n[\n', finalText.indexOf('"messages"\n]')) + 1;
const final = JSON.parse(finalText.slice(start, finalText.indexOf('\n]\n', start) + 2));
const system = calls[0].messages[0];
if (!system.startsWith('system: ')) throw new Error('fig-3-5: the first message of a call is not the system prompt');
const short = message => {
  if (message.type === 'HumanMessage') return `human: ${message.content}`;
  if (message.type === 'ToolMessage') return `tool: ${message.content}`;
  if (message.tool_calls) return `ai: tool_calls ${message.tool_calls[0].name}`;
  return `ai: ${message.content}`;
};
const replies = final.filter(message => message.type === 'AIMessage');

const ROW = 150;
const line = (f, x, y, w, content, hue, options = {}) => {
  f.rect(x, y, w, 20, { fill: color(options.fresh ? `${hue}-fill` : 'paper'), stroke: color(`${hue}-ink`), dash: options.dash, strokeWidth: options.fresh ? 1.4 : 1 });
  f.text(x + 8, y + 14, content, { size: 11, hue: options.fresh ? hue : 'ink', weight: options.fresh ? 700 : undefined, max: w - 12 });
};

module.exports = figure('fig-3-5', {
  height: 400,
  title: 'Cómo el nodo model arma cada petición',
  desc: `Dos filas, una por cada llamada al modelo de la ejecución en 06-agent-run.txt. A la izquierda de cada fila está state.messages antes de la llamada, en teal: ${calls[0].messages.length - 1} mensaje antes de la llamada 1 y ${calls[1].messages.length - 1} antes de la llamada 2. En el medio está la petición que recibió el modelo de chat: primero el system prompt violeta "${system.slice(8)}", punteado porque no está en el state, luego los mismos mensajes del state. Una flecha plum lleva la petición al modelo de chat. Una flecha teal lleva la respuesta de vuelta, y el nodo model la agrega a state.messages: una llamada a herramienta a ${replies[0].tool_calls[0].name} después de la llamada 1, y "${replies[1].content}" después de la llamada 2. Entre las filas el nodo tools agrega el ToolMessage. El state termina con ${final.length} mensajes y sin mensaje system.`,
}, f => {
  f.kicker(20, 18, 'state.messages');
  f.kicker(236, 18, 'la petición');
  f.kicker(510, 18, 'modelo de chat');

  const states = [final.slice(0, calls[0].messages.length - 1), final.slice(0, calls[1].messages.length - 1)];
  states.forEach((state, r) => {
    const top = 34 + r * ROW;
    f.beat(r * 2 + 1);
    f.step(10, top + 10, r + 1, { hue: 'plum' });
    f.rect(20, top - 4, 196, state.length * 24 + 12, { hue: 'teal' });
    state.forEach((message, k) => line(f, 28, top + 2 + k * 24, 180, short(message), 'teal'));

    const request = calls[r].messages;
    f.rect(236, top - 4, 200, request.length * 24 + 12, { stroke: color('plum-ink'), fill: 'none' });
    line(f, 244, top + 2, 184, system, 'violet', { dash: 'dashed', fresh: true });
    state.forEach((message, k) => line(f, 244, top + 26 + k * 24, 184, short(message), 'teal'));
    f.arrow([216, top + 14 + 24], [235, top + 14 + 24], { style: 'call' });

    const model = f.box({ x: 510, y: top - 4, w: 110, h: 44, hue: 'plum', title: `llamada ${calls[r].call}`, sub: `tools: ${calls[r].tools.join(', ')}`, titleSize: 11.5 });
    f.arrow([436, top + 16], [model.x - 1, top + 16], { style: 'model', label: `${request.length} mensajes`, labelX: 473 });

    f.beat(r * 2 + 2);
    const reply = replies[r];
    const y = top + Math.max(state.length * 24 + 12, request.length * 24 + 12) + 14;
    f.path(`M565 ${top + 40} V${y} H${20 + 196 + 1}`, { style: 'write' });
    f.text(340, y - 6, `agregado: ${short(reply)}`, { size: 11.5, hue: 'teal', anchor: 'middle', knock: true });
    line(f, 28, y - 10, 180, short(reply), 'plum', { fresh: true });
  });

  f.beat(5);
  const end = 34 + 2 * ROW + 6;
  f.text(20, end + 10, `luego el nodo tools agrega "${short(final[2])}", y la llamada 2 lo ve.`, { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, end + 28, `Al final de la ejecución state.messages guarda ${final.length} mensajes. El system prompt no es uno de ellos.`, { size: 11, serif: true, hue: 'ink-soft' });
  f.rect(20, end + 40, 14, 12, { fill: color('violet-fill'), stroke: color('violet-ink'), dash: 'dashed' });
  f.text(40, end + 50, 'el system_prompt de create_agent: se envía primero en cada llamada, nunca se guarda', { size: 11, serif: true, hue: 'ink-soft' });
});
