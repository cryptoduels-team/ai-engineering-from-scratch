'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-4-8b', {
  height: 430,
  title: 'Qué hace AutoModeMiddleware con una llamada a herramienta',
  desc: 'El modelo pide dos llamadas a herramienta, delete_branch con name main y add con 2 y 3. Para cada herramienta listada, AutoModeMiddleware le pregunta al modelo de decisión la pregunta noul is_risky, con las instrucciones, la llamada, la descripción de la herramienta, hasta 30 mensajes, y criteria null. delete_branch puntuó 0.999, en o por encima de 0.5, así que recibió un ToolMessage de error y no corrió. add puntuó 0.0, así que corrió y devolvió 5. Una herramienta que no está listada corre sin pregunta.',
}, f => {
  const ai = f.box({ x: 320, y: 12, w: 300, h: 48, hue: 'plum', title: 'AIMessage tool_calls', sub: 'delete_branch(main), add(2, 3)', anchor: 'middle' });
  const q = f.box({ x: 120, y: 100, w: 400, h: 84, hue: 'amber', title: 'pregunta is_risky, tipo noul', sub: ['instrucciones, tool_call, tool_description,', 'hasta 30 mensajes, criteria: null'] });
  f.arrow([320, ai.y + ai.h], [320, q.y - 1], { style: 'call', label: 'cada tool listada' });
  const block = f.box({ x: 20, y: 250, w: 280, h: 64, hue: 'rose', title: 'delete_branch: 0.999', sub: ['0.5 o más: ToolMessage de error,', 'la herramienta no corre'], align: 'left' });
  const run = f.box({ x: 340, y: 250, w: 280, h: 64, hue: 'green', title: 'add: 0.0', sub: ['por debajo de 0.5: la herramienta corre,', 'ToolMessage 5'], align: 'left' });
  f.path(`M220 ${q.y + q.h} V${block.y - 1}`, { style: 'fail' });
  f.path(`M420 ${q.y + q.h} V${run.y - 1}`, { style: 'reply' });
  f.text(228, 222, 'riesgoso', { size: 11, hue: 'rose', knock: true });
  f.text(428, 222, 'permitida', { size: 11, knock: true });
  f.box({ x: 20, y: 344, w: 600, h: 48, hue: 'grey', title: 'una herramienta que falta en tools=', sub: 'corre sin pregunta al modelo de decisión', align: 'left' });
  f.text(20, 418, 'Las probabilidades son las respuestas de Qwen3 4B vía el OllamaDecisionModel del kit.', { size: 11, serif: true, hue: 'ink-soft' });
});
