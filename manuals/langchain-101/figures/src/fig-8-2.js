'use strict';

const fs = require('fs');
const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { flat } = require('../../../_shared/forms.js');

const lab = path.join(__dirname, '../../capture/lab/chat-ui-mac');
const summary = JSON.parse(fs.readFileSync(path.join(lab, 'summary/chatui-mac.json'), 'utf8'));
const seq = summary.requests_after_isolated_browser;
const byN = n => seq.find(r => r.n === n);
const sseEvents = n => fs.readFileSync(path.join(lab, 'runs/sse', `${String(n).padStart(4, '0')}.sse`), 'utf8')
  .replace(/\r\n/g, '\n').split('\n\n')
  .map(block => (block.split('\n').find(l => l.startsWith('event:')) || '').slice(6).trim())
  .filter(Boolean);

const info = byN(9);
const search = byN(10);
const create = byN(14);
const ask = byN(20);
const askHistory = byN(21);
const resume = byN(22);
const resumeHistory = byN(23);
const askEvents = sseEvents(20);
const resumeEvents = sseEvents(22);
const count = (list, name) => list.filter(e => e === name).length;
const s = v => `${v.toFixed(2)} s`;
const tool = summary.tool_runs.find(t => t.name === 'send_email');

const lanes = [
  { title: 'Agent Chat UI', sub: 'navegador', hue: 'violet', draw: (f, x) => flat.terminal(f, x, 18, 'violet', { w: 40, h: 34 }) },
  { title: 'Agent Server', sub: 'langgraph dev', hue: 'indigo', draw: (f, x) => flat.unit(f, x, 22, 'indigo', { w: 34, h: 30 }) },
  { title: 'grafo del agente', sub: 'create_agent, Ollama', hue: 'plum', draw: (f, x) => flat.tower(f, x, 18, 'plum', { w: 34, h: 34 }) },
];
const cx = [70, 340, 540];

const groups = [
  { hue: 'ink', rows: [
    [0, 1, 'call', `GET /info  ${info.status}`, 'al cargar y después de cada conexión'],
    [0, 1, 'call', `POST /threads/search  graph_id ${search.body_shape.metadata.graph_id}`, `limit ${search.body_shape.limit}, llena la lista del historial`],
    [0, 1, 'call', 'POST /threads  metadata {}', 'solo el primer mensaje de un thread'],
  ] },
  { hue: 'ink', rows: [
    [0, 1, 'call', 'POST runs/stream  input.messages', `${ask.body_shape.stream_mode.join(', ')}; on_disconnect ${ask.body_shape.on_disconnect}`],
    [1, 2, 'call', 'run', 'llamada al modelo'],
    [2, 1, 'reply', 'mensaje AI, llamada a herramienta completa', `${s(ask.timing.server_first_model_output_s)} después del POST`],
    [1, 0, 'event', `messages: ${ask.timing.sse_first_ai_value}`, `tarjeta de tool pintada ${s(ask.timing.ui_minus_sse_s)} después`],
    [1, 0, 'state', 'values: __interrupt__', `${count(askEvents, 'values')} events de values, ${count(askEvents, 'messages')} de messages`],
    [0, 1, 'call', `POST /history  limit ${askHistory.body_shape.limit}`, 'después de cada run'],
  ] },
  { hue: 'teal', rows: [
    [0, 1, 'call', 'POST runs/stream  command.resume', `decisions [${resume.body_shape['command.resume'].decisions.map(d => d.type).join(', ')}]; on_disconnect ${resume.body_shape.on_disconnect}`],
    [1, 2, 'call', 'resume desde el checkpoint', `stream_resumable ${resume.body_shape.stream_resumable}`],
    [2, 2, 'effect', `corre ${tool.name}`, ''],
    [1, 0, 'event', `messages: "${resume.timing.sse_first_ai_value}", ${count(resumeEvents, 'messages')} events en total`, `primer token ${s(resume.timing.sse_first_ai_event_s)}, pintado ${s(resume.timing.ui_minus_sse_s)} más`],
    [0, 1, 'call', `POST /history  limit ${resumeHistory.body_shape.limit}`, ''],
  ] },
];

const HEIGHT = 112 + groups.reduce((sum, g) => sum + g.rows.length * 40 + 10, 0) + 30;

module.exports = figure('fig-8-2', {
  height: HEIGHT,
  title: 'Las peticiones de Agent Chat UI para una aprobación',
  desc: `Tres líneas de vida: Agent Chat UI en el navegador, Agent Server bajo langgraph dev, y el grafo del agente en Ollama. Paso 1, al cargar la UI llama GET /info y POST /threads/search con graph_id ${search.body_shape.metadata.graph_id} y limit ${search.body_shape.limit}, y el primer mensaje de un thread llama POST /threads. Paso 2, el mensaje es POST runs/stream con stream modes ${ask.body_shape.stream_mode.join(', ')} y on_disconnect ${ask.body_shape.on_disconnect}. El modelo devuelve la llamada completa ${ask.timing.sse_first_ai_value} ${s(ask.timing.server_first_model_output_s)} después del POST, un evento messages la trae, y un evento values trae __interrupt__. La UI luego llama POST /history. Paso 3, Approve envía POST runs/stream con command.resume decisions ${resume.body_shape['command.resume'].decisions.map(d => d.type).join(', ')}, on_disconnect ${resume.body_shape.on_disconnect} y stream_resumable ${resume.body_shape.stream_resumable}. La herramienta corre, el primer token llega ${s(resume.timing.sse_first_ai_event_s)} después del POST, y la UI lo pinta ${s(resume.timing.ui_minus_sse_s)} después.`,
}, f => {
  lanes.forEach((lane, index) => {
    lane.draw(f, cx[index]);
    f.text(cx[index], 70, lane.title, { size: 11, weight: 700, hue: lane.hue, anchor: 'middle' });
    f.text(cx[index], 84, lane.sub, { size: 11, serif: true, hue: 'ink-soft', anchor: 'middle' });
    f.lifeline(cx[index], 92, HEIGHT - 24);
  });
  let y = 116;
  groups.forEach((group, g) => {
    const top = y;
    f.beat(g + 1);
    group.rows.forEach(([from, to, style, label, note]) => {
      const x1 = cx[from];
      const x2 = cx[to];
      if (from === to) {
        f.rect(x2 - 6, y - 10, 12, 20, { hue: 'olive' });
        f.text(x2 - 14, y + 4, label, { size: 11.5, hue: 'olive', anchor: 'end', knock: true });
      } else {
        f.arrow([x1, y], [x2 + (x2 > x1 ? -1 : 1), y], { style, label, note: note || undefined });
      }
      y += 40;
    });
    f.step(16, top, g + 1, { hue: group.hue });
    if (group.rows.length > 1) f.rule(16, top + 10, 16, y - 46, { hue: 'ink-mute' });
    y += 10;
  });
  f.beat(0);
});
