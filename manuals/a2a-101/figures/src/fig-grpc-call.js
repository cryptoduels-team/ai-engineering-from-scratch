'use strict';

const { figure } = require('../../../_shared/figkit.js');

const lanes = [
  { x: 130, title: 'cliente', sub: 'stub generado', hue: 'violet' },
  { x: 500, title: 'A2AService', sub: 'lf.a2a.v1', hue: 'blue' },
];

const rows = [
  [0, 1, 'call', 'SendStreamingMessage(SendMessageRequest)', 'metadata: a2a-version, a2a-extensions'],
  [1, 0, 'event', 'StreamResponse { task }', 'el Task como lo creó el servidor'],
  [1, 0, 'event', 'StreamResponse { status_update }', 'TaskStatusUpdateEvent'],
  [1, 0, 'event', 'StreamResponse { artifact_update }', 'TaskArtifactUpdateEvent, un chunk'],
  [1, 0, 'event', 'StreamResponse { status_update }', 'un TaskState terminal'],
  [1, 0, 'reply', 'rpc status', 'el stream termina con el rpc'],
];

module.exports = figure('fig-grpc-call', {
  height: 352,
  title: 'Una llamada SendStreamingMessage sobre gRPC',
  desc: 'Una secuencia con dos líneas de vida, un stub de cliente y el A2AService en el paquete lf.a2a.v1. El cliente envía un rpc SendStreamingMessage con un SendMessageRequest y las claves de metadata a2a-version y a2a-extensions. El servidor responde con un stream de mensajes StreamResponse: primero la tarea, luego payloads status_update y artifact_update, y un status_update con un estado terminal. El rpc status termina el stream. La figura usa solo nombres del proto, porque el kit no tiene captura gRPC.',
}, f => {
  for (const lane of lanes) {
    f.box({ x: lane.x, y: 8, w: 150, h: 38, hue: lane.hue, title: lane.title, sub: lane.sub, anchor: 'middle' });
    f.lifeline(lane.x, 46, 340);
  }
  rows.forEach(([from, to, style, label, note], index) => {
    const y = 84 + index * 48;
    f.beat(index + 1);
    f.step(24, y, index + 1);
    const x1 = lanes[from].x;
    const x2 = lanes[to].x;
    f.arrow([x1, y], [x2 + (x2 > x1 ? -1 : 1), y], { style, label, note, labelX: (x1 + x2) / 2 });
  });
});
