'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

function band(f, y, h, label, options = {}) {
  f.rect(20, y, 520, h, { fill: color('paper'), stroke: options.stroke || color('ink-mute'), dash: options.dash });
  [].concat(label).forEach((line, index) => f.text(28, y + 17 + index * 14, line, { size: 11, hue: 'ink-soft' }));
}

function bracket(f, y1, y2, lines) {
  f.rule(552, y1, 552, y2, { hue: 'ink-mute' });
  f.rule(548, y1, 552, y1, { hue: 'ink-mute' });
  f.rule(548, y2, 552, y2, { hue: 'ink-mute' });
  const top = (y1 + y2) / 2 - (lines.length - 1) * 7 + 4;
  lines.forEach((line, index) => f.text(560, top + index * 14, line, { size: 11, hue: 'ink-soft' }));
}

module.exports = figure('fig-spec-layers', {
  height: 510,
  title: 'El stack A2A de test-runner',
  desc: 'El planner, un agente cliente con una cache de tarjetas y una elección de interfaz, está arriba. Debajo están las tres capas de protocolo que A2A define para test-runner en localhost:41241: bindings con las rutas /.well-known/agent-card.json, /a2a/jsonrpc y /a2a/rest, las operaciones, y el modelo de datos. Debajo de la línea discontinua está lo que test-runner construye por sí mismo: un router HTTP, un manejador de peticiones, un almacén de tareas y una emisión de eventos, y debajo la lógica opaca del agente, donde un agente real también tendría un modelo y herramientas.',
}, f => {
  f.kicker(20, 18, 'agente cliente');
  bracket(f, 26, 90, ['tú lo', 'construyes']);
  f.kicker(20, 118, 'protocolo A2A');
  band(f, 126, 60, ['tarjeta y', 'bindings']);
  band(f, 192, 60, 'operaciones');
  band(f, 258, 46, ['modelo de', 'datos']);
  bracket(f, 126, 304, ['A2A', 'lo define']);
  f.rule(20, 320, 540, 320, { dash: 'dashed' });
  f.kicker(20, 344, 'test-runner · localhost:41241');
  band(f, 352, 76, 'servidor');
  band(f, 434, 66, ['lógica', 'del agente'], { stroke: color('plum-ink'), dash: 'dashed' });
  bracket(f, 352, 500, ['dueño', 'construye']);

  f.beat(1);
  f.box({ x: 20, y: 26, w: 448, h: 64, hue: 'violet', title: 'planner', sub: ['cache de tarjetas: agentes por skill id', 'interfaz: JSONRPC, version 1.0'] });

  f.beat(2);
  f.box({ x: 96, y: 132, w: 212, h: 48, hue: 'blue', title: '/.well-known/agent-card.json', sub: 'la tarjeta, un GET simple', titleSize: 11.5, pad: 8 });
  f.arrow([202, 90], [202, 131], { style: 'call', label: 'GET de la tarjeta' });

  f.beat(3);
  f.box({ x: 316, y: 132, w: 112, h: 48, hue: 'blue', title: '/a2a/jsonrpc', sub: 'JSONRPC 1.0', titleSize: 11.5, pad: 8 });
  f.box({ x: 436, y: 132, w: 96, h: 48, hue: 'blue', title: '/a2a/rest', sub: 'HTTP+JSON 1.0', titleSize: 11.5, pad: 8 });
  f.arrow([372, 90], [372, 131], { style: 'call', label: 'POST SendMessage' });

  f.beat(4);
  ['SendMessage · SendStreamingMessage · GetTask', 'ListTasks · CancelTask · SubscribeToTask', '4 operaciones de push config · GetExtendedAgentCard']
    .forEach((line, index) => f.text(110, 209 + index * 15, line, { size: 11 }));

  f.beat(5);
  ['AgentCard · Task · TaskStatus · Message ·', 'Part · Artifact · TaskStatusUpdateEvent ·', 'TaskArtifactUpdateEvent']
    .forEach((line, index) => f.text(110, 270 + index * 15, line, { size: 11 }));

  f.beat(6);
  f.box({ x: 84, y: 358, w: 100, h: 64, hue: 'grey', title: 'router HTTP', sub: ['Handler', 'enruta 3 rutas'], titleSize: 12, pad: 8 });
  f.box({ x: 190, y: 358, w: 120, h: 64, hue: 'blue', title: 'manejador', titleSize: 12, pad: 6, sub: ['Agent.send', 'crea la tarea'] });
  f.box({ x: 316, y: 358, w: 92, h: 64, hue: 'teal', title: 'almacén', titleSize: 12, pad: 8, sub: ['Agent.tasks', 'en memoria'] });
  f.box({ x: 414, y: 358, w: 118, h: 64, hue: 'indigo', title: 'emisión', titleSize: 12, pad: 8, sub: ['Agent.broadcast', 'SSE y webhooks'] });

  f.beat(7);
  f.box({ x: 84, y: 442, w: 150, h: 50, hue: 'plum', title: 'run_tests()', sub: 'agents.py', titleSize: 12, pad: 8 });
  f.box({ x: 242, y: 442, w: 120, h: 50, hue: 'plum', dash: 'dashed', title: 'modelo', sub: 'fuera del kit', titleSize: 12, pad: 8 });
  f.box({ x: 370, y: 442, w: 162, h: 50, hue: 'olive', dash: 'dashed', title: 'Git, contenedor', sub: 'fuera del kit', titleSize: 12, pad: 8 });
});
