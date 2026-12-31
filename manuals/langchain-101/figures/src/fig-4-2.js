'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-4-2', {
  height: 520,
  title: 'Qué estrategia corre, y cómo falla',
  desc: 'Una figura de decisión. Un ToolStrategy explícito y un ProviderStrategy explícito se conservan tal cual. Un esquema simple o AutoStrategy se vuelve ProviderStrategy cuando el perfil del modelo dice que structured_output es true, o cuando el nombre del modelo está en una lista fija, y ToolStrategy en caso contrario. ToolStrategy falla reintentando un error de parseo sin límite de conteo, entrando en bucle hasta el recursion limit cuando el agente no tiene herramientas, y terminando sin structured_response cuando el agente tiene una herramienta propia. ProviderStrategy falla con ValueError en tiempo de build para una union, lanza en un 400 del servidor, y lanza con JSON malo en la primera llamada.',
}, f => {
  f.kicker(20, 20, 'lo que pasas como response_format');
  const tool = f.box({ x: 20, y: 34, w: 196, h: 50, hue: 'violet', title: 'ToolStrategy(s)', sub: 'explícito' });
  const auto = f.box({ x: 222, y: 34, w: 196, h: 50, hue: 'violet', title: 'un esquema simple', sub: 'o AutoStrategy(s)' });
  const prov = f.box({ x: 424, y: 34, w: 196, h: 50, hue: 'violet', title: 'ProviderStrategy(s)', sub: 'explícito' });
  const profile = f.box({ x: 222, y: 118, w: 196, h: 50, hue: 'amber', title: 'model.profile', sub: 'dice structured_output?' });
  const name = f.box({ x: 222, y: 202, w: 196, h: 50, hue: 'amber', title: 'nombre del modelo', sub: '¿en la lista fija?' });
  const toolOut = f.box({ x: 20, y: 290, w: 260, h: 50, hue: 'blue', title: 'corre ToolStrategy', sub: 'una tool por schema, tool_choice any' });
  const provOut = f.box({ x: 360, y: 290, w: 260, h: 50, hue: 'blue', title: 'corre ProviderStrategy', sub: 'response_format, un intento' });
  f.arrow([70, tool.y + tool.h], [70, toolOut.y - 1], { style: 'call', label: 'tal cual' });
  f.arrow([570, prov.y + prov.h], [570, provOut.y - 1], { style: 'call', label: 'tal cual' });
  f.arrow([auto.cx, auto.y + auto.h], [auto.cx, profile.y - 1], { style: 'call' });
  f.path(`M${profile.x + profile.w} ${profile.cy} H510 V${provOut.y - 1}`, { style: 'state' });
  f.text(426, profile.cy - 6, 'sí', { size: 11, hue: 'amber', knock: true });
  f.arrow([profile.cx, profile.y + profile.h], [profile.cx, name.y - 1], { style: 'state', label: 'no' });
  f.path(`M${name.x + name.w} ${name.cy} H460 V${provOut.y - 1}`, { style: 'state' });
  f.text(426, name.cy - 6, 'sí', { size: 11, hue: 'amber', knock: true });
  f.path(`M${name.x} ${name.cy} H170 V${toolOut.y - 1}`, { style: 'state' });
  f.text(186, name.cy - 6, 'no', { size: 11, hue: 'amber', knock: true });
  f.kicker(20, 372, 'cómo falla cada uno');
  const toolFail = f.box({ x: 20, y: 384, w: 290, h: 92, hue: 'rose', title: 'ToolStrategy', sub: ['error de parseo: reintento sin conteo', 'tools=[]: bucle hasta el recursion limit', 'tu tool + texto: sin resultado ni error'], align: 'left' });
  const provFail = f.box({ x: 330, y: 384, w: 290, h: 92, hue: 'rose', title: 'ProviderStrategy', sub: ['una union: ValueError en el build', 'un 400 del servidor: lanza', 'JSON malo: lanza en la primera llamada'], align: 'left' });
  f.arrow([230, toolOut.y + toolOut.h], [230, toolFail.y - 1], { style: 'fail' });
  f.arrow([490, provOut.y + provOut.h], [490, provFail.y - 1], { style: 'fail' });
  f.text(20, 504, 'Ningún fallo en tiempo de ejecución mueve una ejecución de una estrategia a la otra.', { size: 11, serif: true, hue: 'ink-soft' });
});
