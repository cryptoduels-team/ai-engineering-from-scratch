'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-7-4b', {
  height: 400,
  title: 'Las herramientas y el estado que agrega create_deep_agent',
  desc: 'La captura llamó a create_deep_agent con Qwen3 4B en Ollama, la herramienta add, y el system prompt You keep notes. El agente principal tuvo nueve herramientas ligadas: ls, read_file, write_file, edit_file, delete, glob y grep de FilesystemMiddleware, task de SubAgentMiddleware, y add del llamador. Su estado ganó un channel files que guardó /notes.md. La herramienta task inició el subagente general-purpose, que tuvo las mismas herramientas sin task, y cuyo system prompt tenía 286 caracteres. El grafo ganó dos nodos de middleware, PatchToolCallsMiddleware.before_agent y _ParentNotifierMiddleware.after_agent. No hay herramienta write_todos ni herramienta execute.',
}, f => {
  f.box({ x: 20, y: 14, w: 600, h: 44, hue: 'violet', title: 'create_deep_agent(model=llm(), tools=[add], system_prompt="You keep notes.")', titleSize: 11.5, sub: 'tu llamada' });
  f.kicker(20, 84, 'herramientas ligadas en cada llamada principal al modelo: 9');
  f.box({ x: 20, y: 96, w: 300, h: 60, hue: 'green', title: 'FilesystemMiddleware', sub: ['ls, read_file, write_file, edit_file,', 'delete, glob, grep'], align: 'left' });
  const task = f.box({ x: 336, y: 96, w: 140, h: 60, hue: 'green', title: 'SubAgent', sub: ['Middleware', 'task'], align: 'left' });
  f.box({ x: 492, y: 96, w: 128, h: 60, hue: 'violet', title: 'tuyas', sub: ['add'], align: 'left' });
  f.kicker(20, 186, 'estado y grafo');
  f.box({ x: 20, y: 198, w: 300, h: 60, hue: 'teal', title: 'channel files en el estado', sub: ['/notes.md: content, encoding,', 'created_at, modified_at'], align: 'left' });
  f.box({ x: 336, y: 198, w: 284, h: 60, hue: 'indigo', title: 'dos nodos de middleware', sub: ['PatchToolCallsMiddleware.before_agent', '_ParentNotifierMiddleware.after_agent'], align: 'left' });
  const sub = f.box({ x: 336, y: 300, w: 284, h: 60, hue: 'blue', title: 'subagente general-purpose', sub: ['8 herramientas: las mismas, sin task', 'su propio prompt, 286 caracteres'], align: 'left' });
  f.path(`M${task.cx} ${task.y + task.h} V178 H628 V${sub.cy} H${sub.x + sub.w + 1}`, { style: 'call' });
  f.text(20, 318, 'Sin ligar en 0.7.38:', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 336, 'write_todos, ahora opt-in, y', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 354, 'execute, que lista el docstring.', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 390, 'De la ejecución del kit en Qwen3 4B: la llamada 5 de 6 es la del subagente.', { size: 11, serif: true, hue: 'ink-soft' });
});
