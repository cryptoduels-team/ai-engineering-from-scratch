'use strict';

const { figure } = require('../../../_shared/figkit.js');

const columns = [
  { x: 16, kicker: 'v1, dos modes', outer: 'una tuple', outerSub: ['(mode, data)', 'la forma cambia por mode'], inner: 'data', innerSub: ['(ToolMessage, metadata)', 'langgraph_node: tools'], where: 'chunk 3 de messages' },
  { x: 222, kicker: 'v2, cualquier mode', outer: 'un dict StreamPart', outerSub: ['type, ns, data', 'type: messages'], inner: 'data', innerSub: ['message: ToolMessage', 'metadata: node tools'], where: 'part 3' },
  { x: 428, kicker: 'v3 event', outer: 'un event frame', outerSub: ['type, method, params, seq', 'method: tools'], inner: 'params.data', innerSub: ['event: tool-finished', 'output: ToolMessage'], where: 'seq 9' },
];

module.exports = figure('fig-5-1b', {
  height: 270,
  title: 'El mismo resultado de herramienta en v1, v2 y v3',
  desc: 'Tres columnas, una por API de stream, cada una trae el ToolMessage 5 de la herramienta add. v1 con dos modos devuelve una tupla del modo y los datos, y los datos son el ToolMessage con su metadata. v2 devuelve un dict StreamPart con type, ns y data. v3 devuelve un marco de evento con type, method, params y seq, donde method es tools y los datos son el evento tool-finished con el ToolMessage como output.',
}, f => {
  columns.forEach(col => {
    f.kicker(col.x, 18, col.kicker);
    const outer = f.box({ x: col.x, y: 30, w: 196, h: 64, hue: 'indigo', title: col.outer, sub: col.outerSub, align: 'left' });
    const inner = f.box({ x: col.x, y: 128, w: 196, h: 64, hue: 'green', title: col.inner, sub: col.innerSub, align: 'left' });
    f.arrow([col.x + 98, outer.y + outer.h], [col.x + 98, inner.y - 1], { style: 'event' });
    f.text(col.x, 218, col.where, { size: 11, serif: true, hue: 'ink-soft' });
  });
  f.rule(217, 10, 217, 226, { dash: 'dashed' });
  f.rule(423, 10, 423, 226, { dash: 'dashed' });
  f.text(16, 254, 'Las tres traen el mismo ToolMessage, con content 5 y el tool_call_id de la llamada.', { size: 11, serif: true, hue: 'ink-soft' });
});
