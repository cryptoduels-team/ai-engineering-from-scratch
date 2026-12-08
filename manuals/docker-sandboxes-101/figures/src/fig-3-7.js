'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-3-7', {
  height: 440,
  title: 'Un registro, dos gateways, dos listas de herramientas',
  desc: 'En el host, el almacén MCP contiene m101-deepwiki, registrado con sbx mcp add desde https://mcp.deepwiki.com/mcp como un servidor remoto streamable-http que no necesita OAuth. Cada sandbox tiene su propio gateway en MCP_GATEWAY_URL http://mcp-gateway.docker.internal/mcp. La sandbox m101-mcp se creó con --static-mcp m101-deepwiki y lista ask_wiki_question, read_wiki_contents, read_wiki_structure, code-mode y mcp-exec. La sandbox m101-mcp-dyn arrancó con code-mode, mcp-add, mcp-config-set, mcp-exec y mcp-find, y sbx mcp load añadió las tres herramientas deepwiki con un aviso tools/list_changed. El servidor remoto corre fuera de la VM y no se capturó ningún servidor OAuth.',
}, f => {
  f.kicker(20, 18, 'host');
  f.kicker(350, 18, 'sandboxes');

  const remote = f.box({ x: 350, y: 26, w: 270, h: 50, hue: 'grey', title: 'mcp.deepwiki.com/mcp', sub: 'endpoint remoto, fuera de la VM' });
  const store = f.box({ x: 20, y: 26, w: 270, h: 84, hue: 'olive', title: 'sbx mcp add m101-deepwiki', sub: ['--url https://mcp.deepwiki.com/mcp', 'remote · streamable-http', 'requires_oauth: false · auth status: []'] });
  f.arrow(store.right(26), [remote.x - 1, 52], { style: 'effect', label: 'sin política', labelX: 320 });

  const gw1 = f.box({ x: 70, y: 150, w: 230, h: 56, hue: 'olive', title: 'mcp-gateway-m101-mcp', sub: 'static · --static-mcp' });
  const gw2 = f.box({ x: 70, y: 280, w: 230, h: 56, hue: 'olive', title: 'gateway de m101-mcp-dyn', sub: 'dynamic · sbx mcp load' });
  f.arrow([150, 110], [150, 149], { style: 'call', label: 'fijado al crear' });
  f.path('M40 110 V308 H69', { style: 'call' });
  f.text(48, 250, 'load, en vivo', { size: 11.5, knock: true });

  const sb1 = f.box({ x: 372, y: 128, w: 248, h: 100, hue: 'blue', title: 'm101-mcp · tools/list', sub: ['ask_wiki_question read_wiki_contents', 'read_wiki_structure', 'code-mode mcp-exec', 'sin mcp-find, mcp-add, mcp-config-set'] });
  const sb2 = f.box({ x: 380, y: 250, w: 240, h: 124, hue: 'blue', title: 'm101-mcp-dyn · tools/list', sub: ['antes: code-mode mcp-add', 'mcp-config-set mcp-exec mcp-find', 'tras load: + ask_wiki_question', 'read_wiki_contents', 'read_wiki_structure'] });
  f.arrow(gw1.right(), [sb1.x - 1, gw1.cy], { style: 'call', label: 'gateway URL', labelSize: 11 });
  f.arrow(gw2.right(), [sb2.x - 1, gw2.cy], { style: 'event', label: 'list_changed', labelSize: 11 });

  f.box({ x: 20, y: 386, w: 600, h: 40, hue: 'grey', dash: 'dashed', title: '<server>-authorize y sbx mcp auth: sin servidor OAuth en esta capture', titleSize: 11.5, weight: 400 });
});
