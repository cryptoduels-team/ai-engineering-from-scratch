'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

const fsNames = ['directory_tree, edit_file,', 'list_directory, read_file,', 'read_multiple_files,', 'search_files_content,', 'write_file, create_directory,', 'remove_directory'];

const mcpRows = [
  { y: 236, entry: 'ref: docker:duckduckgo', runtime: 'MCP Gateway', how: 'servidor en container' },
  { y: 298, entry: 'command, args, env', runtime: 'proceso hijo', how: 'stdio, aqua install' },
  { y: 360, entry: 'remote.url', runtime: 'endpoint de red', how: 'streamable o sse' },
];

module.exports = figure('fig-5-3', {
  height: 424,
  title: 'Qué le da cada entrada de toolset al modelo',
  desc: 'Tres columnas: la entrada de toolset en el archivo de agente, lo que el runtime arranca para ella, y los nombres de herramientas que llegan a la petición del modelo. Filas capturadas: type filesystem es un toolset integrado en el proceso docker-agent y da nueve herramientas, directory_tree, edit_file, list_directory, read_file, read_multiple_files, search_files_content, write_file, create_directory y remove_directory; type shell da una herramienta, shell, con cmd, cwd y timeout, un comando por llamada. Filas de los docs, no ejecutadas: type mcp con ref docker:duckduckgo corre un servidor del catálogo en un container a través del MCP Gateway, type mcp con command, args y env arranca un proceso hijo sobre stdio con auto-instalación aqua, y type mcp con remote.url llega a un endpoint de red sobre streamable HTTP o SSE; cada una da las herramientas que lista su servidor.',
}, f => {
  f.kicker(20, 18, 'entrada en el archivo de agente');
  f.kicker(280, 18, 'qué corre');
  f.kicker(400, 18, 'nombres que recibe el modelo');

  const fsEntry = f.box({ x: 20, y: 30, w: 170, h: 104, hue: 'violet', title: 'type: filesystem', sub: ['files.yaml'] });
  const fsRun = f.box({ x: 215, y: 30, w: 160, h: 104, hue: 'olive', title: 'toolset integrado', sub: ['dentro del', 'proceso docker-agent'] });
  f.rect(400, 30, 220, 104, { fill: color('olive-fill'), stroke: color('olive-ink') });
  fsNames.forEach((line, index) => f.text(410, 50 + index * 15, line, { size: 11 }));
  f.arrow(fsEntry.right(), [fsRun.x - 1, fsEntry.cy], { style: 'call' });
  f.arrow(fsRun.right(), [399, fsEntry.cy], { style: 'reply' });

  const shEntry = f.box({ x: 20, y: 146, w: 170, h: 52, hue: 'violet', title: 'type: shell', sub: ['files.yaml, guarded.yaml'] });
  const shRun = f.box({ x: 215, y: 146, w: 160, h: 52, hue: 'olive', title: 'toolset integrado', sub: ['un comando por llamada'] });
  const shTool = f.box({ x: 400, y: 146, w: 220, h: 52, hue: 'olive', title: 'shell', sub: ['cmd, cwd, timeout (30 s)'] });
  f.arrow(shEntry.right(), [shRun.x - 1, shEntry.cy], { style: 'call' });
  f.arrow(shRun.right(), [shTool.x - 1, shEntry.cy], { style: 'reply' });

  f.kicker(20, 226, 'tres formas de type: mcp, de los docs, no ejecutado');
  for (const row of mcpRows) {
    const entry = f.box({ x: 20, y: row.y, w: 170, h: 52, hue: 'violet', dash: 'dashed', title: 'type: mcp', sub: [row.entry] });
    const run = f.box({ x: 215, y: row.y, w: 160, h: 52, hue: 'olive', dash: 'dashed', title: row.runtime, sub: [row.how] });
    const tools = f.box({ x: 400, y: row.y, w: 220, h: 52, hue: 'olive', dash: 'dashed', title: 'herramientas del servidor', sub: ['nombres de tools/list'] });
    f.arrow(entry.right(), [run.x - 1, entry.cy], { style: 'call' });
    f.arrow(run.right(), [tools.x - 1, entry.cy], { style: 'reply' });
  }
});
