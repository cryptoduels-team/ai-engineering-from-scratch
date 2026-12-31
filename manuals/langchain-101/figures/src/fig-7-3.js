'use strict';

const { figure } = require('../../../_shared/figkit.js');

const rows = [
  ["MCPAdapter('server.py')", 'un string que no es una URL', 'ValueError, sin launch', 'rechazado en la construcción', 'rose'],
  ['la tool reporta isError', 'ToolError en el server', 'ToolMessage, status error', 'la run sigue', 'green'],
  ['excepción en la tool', 'RuntimeError en el server', 'ToolMessage, status error', 'la run sigue', 'green'],
  ['tool lenta, client default', 'slow(2) espera 2.0 s', 'ToolMessage, status success', 'el adapter no tiene timeout', 'grey'],
  ['tool lenta, Client(timeout=1)', 'slow(5) por stdio o HTTP', 'MCPError: timed out', 'lanzó después de 1.0 s', 'rose'],
  ['crash del server, stdio', 'os._exit(3) a media call', 'MCPError: Connection closed', 'la run aborta, la next call relanza', 'rose'],
  ['crash del server, HTTP', 'os._exit(3) a media call', 'RemoteProtocolError', 'luego las runs fallan al conectar', 'rose'],
];

module.exports = figure('fig-7-3', {
  height: 470,
  title: 'Qué le hace cada fallo de MCP a una ejecución',
  desc: 'Siete filas, cada una va de un caso a la izquierda a su resultado a la derecha. Un destino string que no es una URL http o https lanza ValueError y no lanza nada. Una herramienta que reporta isError y una herramienta que lanza una excepción de Python se vuelven ambas un ToolMessage con status error, y la ejecución sigue. Una herramienta lenta con el cliente por defecto devuelve después de 2.0 segundos, porque el adapter no tiene timeout. Un Client de FastMCP con timeout 1 lanza MCPError timed out después de 1.0 segundos. Un crash del servidor por stdio lanza MCPError Connection closed y aborta la ejecución, y la siguiente llamada vuelve a iniciar el servidor. Un crash del servidor por HTTP lanza RemoteProtocolError en la llamada, y la ejecución del agente y las llamadas posteriores luego fallan al conectar, porque nada vuelve a iniciar el servidor.',
}, f => {
  f.kicker(20, 20, 'el caso');
  f.kicker(360, 20, 'qué recibe la ejecución');
  rows.forEach(([kind, detail, result, after, hue], i) => {
    const y = 32 + i * 60;
    const left = f.box({ x: 20, y, w: 270, h: 48, hue: 'grey', title: kind, sub: detail, align: 'left' });
    const right = f.box({ x: 360, y, w: 260, h: 48, hue, title: result, sub: after, align: 'left' });
    f.arrow(left.right(), [right.x - 1, left.cy], { style: hue === 'rose' ? 'fail' : 'reply' });
  });
  f.text(20, 462, 'Desde el Mac, una ejecución de cada caso, langchain 1.5.0 con fastmcp 4.2.0.', { size: 11, serif: true, hue: 'ink-soft' });
});
