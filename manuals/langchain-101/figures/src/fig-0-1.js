'use strict';

const { figure } = require('../../../_shared/figkit.js');

const lanes = [
  { title: 'tu código', sub: 'agent.invoke', hue: 'violet' },
  { title: 'grafo agent', sub: 'create_agent', hue: 'indigo' },
  { title: 'modelo de chat', sub: 'Qwen3 4B', hue: 'plum' },
  { title: 'herramienta', sub: 'add, flaky_disk', hue: 'green' },
  { title: 'checkpointer', sub: 'InMemorySaver', hue: 'teal' },
  { title: 'LangSmith', sub: 'fuera', hue: 'olive' },
];
const cx = index => 60 + index * 104;

const rows = [
  [0, 1, 'call', 'invoke: What is 2 + 3?', 'una llamada · tinta sólida'],
  [1, 2, 'model', 'system: You add numbers.', 'una llamada al modelo · plum sólido'],
  [2, 1, 'reply', 'tool_calls: add(a=2, b=3)', 'una respuesta · tinta punteada'],
  [1, 4, 'write', 'checkpoint step 1', 'una escritura duradera · teal sólido'],
  [1, 3, 'state', 'next: tools', 'un cambio de estado · ámbar punteado'],
  [1, 0, 'event', 'custom: lookup A-17', 'un evento · índigo punteado'],
  [1, 5, 'effect', 'POST /runs, 7 veces', 'un efecto externo · oliva punteado'],
  [3, 1, 'fail', 'RuntimeError: disk on fire', 'un fallo · rosa punteada'],
];

module.exports = figure('fig-0-1', {
  height: 470,
  title: 'Cómo leer una figura de secuencia en este manual',
  desc: 'Seis líneas de vida: tu código, el grafo del agente de create_agent, el modelo de chat Qwen3 4B en Ollama, una herramienta, el checkpointer, y LangSmith fuera del proceso. Ocho filas numeradas usan los ocho estilos de flecha: invoke con What is 2 + 3? como una llamada en tinta sólida, el system prompt You add numbers. como una llamada al modelo en plum sólido, la llamada a herramienta add con a=2 y b=3 como una respuesta en tinta punteada, checkpoint step 1 como una escritura duradera en teal sólido, next tools como un cambio de estado en ámbar punteado, el valor de stream custom lookup A-17 como un stream en índigo punteado, siete peticiones POST /runs como un efecto externo en oliva punteado, y RuntimeError disk on fire como un fallo en rosa punteada.',
}, f => {
  lanes.forEach((lane, index) => {
    f.box({ x: cx(index), y: 8, w: 100, h: 40, hue: lane.hue, title: lane.title, sub: lane.sub, titleSize: 11, anchor: 'middle', pad: 3 });
    f.lifeline(cx(index), 48, 460);
  });
  rows.forEach(([from, to, style, label, note], index) => {
    const y = 84 + index * 48;
    f.beat(index + 1);
    f.step(16, y, index + 1, { hue: style === 'fail' ? 'rose' : undefined });
    const x1 = cx(from);
    const x2 = cx(to);
    f.arrow([x1, y], [x2 + (x2 > x1 ? -1 : 1), y], { style, label, note });
  });
});
