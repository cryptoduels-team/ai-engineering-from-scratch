'use strict';

const { figure } = require('../../../_shared/figkit.js');

const rows = [
  [['blue', 'una tarjeta en una ruta conocida', '/.well-known/agent-card.json'], ['a qué agentes confiar', 'registries, allowlists, claves de firma']],
  [['blue', 'esquemas de seguridad declarados', 'las credenciales viajan en headers HTTP'], ['emitir las credenciales', 'tokens, OAuth, un canal de operator']],
  [['amber', 'ids y estados de tarea', 'una tarea terminada nunca cambia'], ['qué permite una aprobación', 'política de autorización y auditoría']],
  [['indigo', 'eventos ordenados por stream', 'al menos un intento por webhook'], ['efectos exactly-once', 'dedupe y handlers idempotentes']],
  [['teal', 'GetTask mientras se conserva', 'no se fija periodo de retención'], ['tus propios registros de tareas', 'retención, historial, purge']],
  [['green', 'cuatro clases de part', 'cada una con su media type'], ['en qué creer', 'validación, chequeos de inyección']],
];

module.exports = figure('fig-guarantees', {
  height: 430,
  title: 'Lo que garantiza A2A y lo que construye el host',
  desc: 'Dos columnas de seis filas. A la izquierda, lo que garantiza la especificación A2A: una tarjeta en una ruta conocida, esquemas de seguridad declarados con credenciales en headers HTTP, ids y estados de tarea donde una tarea terminada nunca cambia, eventos ordenados por stream con al menos un intento por webhook, tareas legibles con GetTask mientras el servidor las conserva, y cuatro clases de part con media types. A la derecha, en gris, lo que construye el host: a qué agentes confiar, emitir credenciales, qué permite una aprobación, efectos exactly-once, sus propios registros de tareas y su retención, y en qué contenido creer.',
}, f => {
  f.kicker(20, 18, 'A · lo que garantiza el protocolo');
  f.kicker(336, 18, 'B · lo que construye el host');
  f.rule(320, 8, 320, 422, { dash: 'dashed' });
  rows.forEach(([[hue, title, sub], [hostTitle, hostSub]], index) => {
    const y = 30 + index * 66;
    f.beat(index + 1);
    f.box({ x: 20, y, w: 284, h: 50, hue, title, sub });
    f.box({ x: 336, y, w: 284, h: 50, hue: 'grey', title: hostTitle, sub: hostSub });
    f.rule(304, y + 25, 336, y + 25);
  });
});
