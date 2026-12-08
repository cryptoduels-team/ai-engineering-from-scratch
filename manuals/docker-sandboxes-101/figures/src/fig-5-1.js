'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-5-1', {
  height: 372,
  title: 'Una run de docker-agent desde el archivo de agente hasta sus salidas',
  desc: 'Fila superior: files.yaml con un agente root, el modelo local y dos toolsets lo carga docker-agent run con el flag exec y dos mensajes; sin exec la misma run dibuja la TUI. Fila del medio: el bucle del agente de root manda llamadas al modelo a dmr/ai/qwen3:4b en Model Runner en localhost:12434 y llamadas a herramientas a las diez herramientas de filesystem y shell. Fila inferior: el bucle escribe la respuesta final a stdout, 67 eventos NDJSON con el flag json, y una sesión a session.db. El flag record escribe los intercambios con el modelo a la cassette 18-files.yaml, y el flag fake los reproduce en lugar de Model Runner.',
}, f => {
  f.kicker(20, 18, 'una run de files.yaml');
  const file = f.box({ x: 20, y: 34, w: 165, h: 56, hue: 'violet', title: 'files.yaml', sub: ['un agente, root', 'modelo local, 2 sets'] });
  const run = f.box({ x: 237, y: 34, w: 165, h: 56, hue: 'violet', title: 'docker-agent run', sub: ['--exec, dos mensajes'] });
  const tui = f.box({ x: 455, y: 34, w: 165, h: 56, hue: 'grey', dash: 'dashed', title: 'TUI', sub: ['sin --exec'] });
  f.arrow(file.right(), [run.x - 1, file.cy], { style: 'call', label: 'carga' });
  f.arrow(run.right(), [tui.x - 1, run.cy], { style: 'reply' });

  const model = f.box({ x: 20, y: 150, w: 165, h: 60, hue: 'plum', title: 'dmr/ai/qwen3:4b', sub: ['Model Runner', 'localhost:12434'] });
  const loop = f.box({ x: 237, y: 150, w: 165, h: 60, hue: 'violet', title: 'bucle: root', sub: ['un turno por llamada'] });
  const tools = f.box({ x: 455, y: 150, w: 165, h: 60, hue: 'olive', title: 'filesystem, shell', sub: ['10 herramientas, como', 'list_directory, shell'] });
  f.arrow([run.cx, 90], [run.cx, 149], { style: 'call', label: 'turno 1, turno 2' });
  f.arrow([loop.x, 170], [model.x + model.w + 1, 170], { style: 'model' });
  f.arrow([model.x + model.w, 190], [loop.x - 1, 190], { style: 'reply' });
  f.arrow([loop.x + loop.w, 170], [tools.x - 1, 170], { style: 'effect' });
  f.arrow([tools.x, 190], [loop.x + loop.w + 1, 190], { style: 'reply' });

  const cassette = f.box({ x: 20, y: 276, w: 140, h: 56, hue: 'teal', title: '18-files.yaml', sub: ['la cassette'] });
  const stdout = f.box({ x: 175, y: 276, w: 140, h: 56, hue: 'grey', title: 'stdout', sub: ['solo resp. final', 'con --last'] });
  const events = f.box({ x: 330, y: 276, w: 140, h: 56, hue: 'indigo', title: '--json', sub: ['NDJSON, 67 eventos'] });
  const db = f.box({ x: 485, y: 276, w: 135, h: 56, hue: 'teal', title: 'session.db', sub: ['una sesión por run'] });
  f.arrow([60, 210], [60, 275], { style: 'write', label: '--record' });
  f.arrow([140, 275], [140, 211], { style: 'reply', label: '--fake' });
  f.arrow([270, 210], [stdout.cx, 275], { style: 'reply' });
  f.arrow([370, 210], [events.cx, 275], { style: 'event' });
  f.arrow([402, 204], [db.cx, 275], { style: 'write' });
  f.text(20, 360, 'Cuadro discontinuo: no se ejecutó en la capture. Cada cuadro sólido fue capturado.', { size: 11, serif: true, hue: 'ink-soft' });
});
