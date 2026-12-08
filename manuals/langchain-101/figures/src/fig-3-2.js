'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-3-2', {
  height: 340,
  title: 'Cómo init_chat_model resuelve un string de modelo',
  desc: 'Una figura de decisión con tres pruebas en orden. Primero, ¿la parte antes del primer dos puntos es un provider conocido? openai:gpt-4.1 y ollama:qwen3:4b dicen sí y construyen ChatOpenAI y ChatOllama. Segundo, ¿el nombre empieza con un prefijo conocido como gpt-, o3 o claude? gpt-4.1-mini y claude-haiku-4-5 dicen sí y construyen ChatOpenAI y ChatAnthropic. Tercero, cualquier otro string como qwen3:4b lanza ValueError: Unable to infer model provider, antes de cualquier petición.',
}, f => {
  const test = (y, title, sub) => f.box({ x: 20, y, w: 260, h: 56, hue: 'blue', title, sub, align: 'left' });
  const out = (y, title, sub, hue) => f.box({ x: 360, y, w: 260, h: 56, hue, title, sub, align: 'left' });
  const t1 = test(20, '¿prefijo de provider conocido?', 'la parte antes del primer dos puntos');
  const o1 = out(20, 'ollama:qwen3:4b', 'ChatOllama, modelo qwen3:4b', 'plum');
  const t2 = test(120, '¿nombre conocido al inicio?', 'gpt-, o1, o3, claude, gemini');
  const o2 = out(120, 'claude-haiku-4-5', 'ChatAnthropic', 'plum');
  const o3 = out(220, 'qwen3:4b', 'ValueError: Unable to infer', 'rose');
  f.arrow(t1.right(), [o1.x - 1, t1.cy], { style: 'call', label: 'sí' });
  f.arrow(t2.right(), [o2.x - 1, t2.cy], { style: 'call', label: 'sí' });
  f.arrow([150, t1.y + t1.h], [150, t2.y - 1], { style: 'call', label: 'no' });
  f.path(`M150 ${t2.y + t2.h} L150 248 L${o3.x - 1} 248`, { style: 'fail' });
  f.text(158, 196, 'no', { size: 11.5 });
  f.text(20, 300, 'qwen3 no es un provider conocido, así que solo cuenta el primer dos puntos de ollama:qwen3:4b.', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 320, 'El error viene antes de que cualquier petición llegue a un provider.', { size: 11, serif: true, hue: 'ink-soft' });
});
