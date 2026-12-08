'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

function exchange(f, y, lines) {
  const h = lines.length * 18 + 12;
  f.rect(20, y, 400, h, { fill: color('paper'), stroke: color('panel-edge') });
  lines.forEach((line, index) => f.text(32, y + 20 + index * 18, line, { size: 11 }));
  return y + h;
}

module.exports = figure('fig-6-2', {
  height: 396,
  title: 'Un archivo de agente servido sobre ACP y sobre MCP',
  desc: 'Banda superior: un editor lanza docker-agent serve acp pong.yaml y escribe líneas JSON-RPC a su stdin. initialize devuelve agentCapabilities y agentInfo docker agent v1.149.0 en protocolVersion 1. session/new manda primero una notificación session/update con los slash commands compact y usage, y luego el resultado con configOptions y el modo default. Banda inferior: curl poste a serve mcp --http en 127.0.0.1:8081/mcp. initialize pide 2026-07-28 y recibe 2025-11-25, notifications/initialized recibe 202 Accepted, tools/list devuelve una herramienta llamada pong con un argumento message, y tools/call devuelve structuredContent.response pong. Ambos servidores ejecutan el agente root de pong.yaml sobre dmr/ai/qwen3:4b.',
}, f => {
  f.kicker(20, 20, 'ACP sobre stdio');
  const editor = f.box({ x: 20, y: 30, w: 130, h: 48, hue: 'grey', title: 'editor', sub: 'cliente ACP' });
  const acp = f.box({ x: 250, y: 30, w: 170, h: 48, hue: 'indigo', title: 'serve acp', sub: 'stdin y stdout' });
  f.arrow(editor.right(), [acp.x - 1, editor.cy], { style: 'call', label: 'stdio' });
  exchange(f, 90, [
    '>> initialize, protocolVersion 1',
    '<< agentCapabilities, agentInfo docker agent',
    '>> session/new, cwd, mcpServers []',
    '<< session/update: commands compact, usage',
    '<< result: configOptions, currentModeId default',
  ]);

  f.kicker(20, 214, 'MCP sobre streaming HTTP');
  const curl = f.box({ x: 20, y: 224, w: 130, h: 48, hue: 'grey', title: 'curl', sub: 'cliente MCP' });
  const mcp = f.box({ x: 250, y: 224, w: 170, h: 48, hue: 'indigo', title: 'serve mcp --http', sub: '127.0.0.1:8081/mcp' });
  f.arrow(curl.right(), [mcp.x - 1, curl.cy], { style: 'call', label: 'HTTP POST' });
  exchange(f, 284, [
    '>> initialize, asks 2026-07-28',
    '<< protocolVersion 2025-11-25',
    '>> notifications/initialized, 202 Accepted',
    '>> tools/list << one tool pong(message)',
    '>> tools/call << structuredContent.response',
  ]);

  const agent = f.box({ x: 470, y: 30, w: 150, h: 354, hue: 'violet', title: 'pong.yaml', sub: ['agente root', 'dmr/ai/qwen3:4b', 'temperature 0'] });
  f.arrow(acp.right(), [agent.x - 1, acp.cy], { style: 'call' });
  f.arrow(mcp.right(), [agent.x - 1, mcp.cy], { style: 'call' });
});
