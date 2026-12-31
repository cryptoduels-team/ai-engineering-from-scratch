'use strict';

const { figure } = require('../../../_shared/figkit.js');

const rows = [
  [['blue', 'una tarjeta en una ruta conocida', '/.well-known/agent-card.json'], ['en qué agentes confiar', 'registros, listas de acceso y firmas']],
  [['blue', 'esquemas de seguridad declarados', 'credenciales en cabeceras HTTP'], ['emitir las credenciales', 'tokens, OAuth, un canal del operador']],
  [['amber', 'identificadores y estados de tarea', 'una tarea terminada nunca cambia'], ['qué permite una aprobación', 'política de autorización y auditoría']],
  [['indigo', 'eventos ordenados por flujo', 'al menos un intento por webhook'], ['efectos una sola vez', 'deduplicación y gestión idempotente']],
  [['teal', 'GetTask mientras se conserva', 'sin plazo de retención fijo'], ['tus propios registros de tareas', 'retención, historial y eliminación']],
  [['green', 'cuatro clases de partes', 'cada una con su tipo de contenido'], ['en qué creer', 'validación y detección de inyecciones']],
];

module.exports = figure('fig-guarantees', {
  height: 430,
  title: 'Lo que garantiza A2A y lo que implementa el anfitrión',
  desc: 'Dos columnas de seis filas. A la izquierda, lo que garantiza la especificación A2A: una tarjeta en una ruta conocida, esquemas de seguridad declarados con credenciales en cabeceras HTTP, identificadores y estados de tarea donde una tarea terminada nunca cambia, eventos ordenados por flujo con al menos un intento por webhook, tareas legibles con GetTask mientras el servidor las conserva, y cuatro categorías de partes con sus tipos de contenido. A la derecha, en gris, lo que implementa el anfitrión: en qué agentes confiar, emitir credenciales, qué permite una aprobación, efectos una sola vez, sus propios registros de tareas y su retención, y en qué contenido creer.',
}, f => {
  f.kicker(20, 18, 'A · lo que garantiza el protocolo');
  f.kicker(336, 18, 'B · lo que implementa el anfitrión');
  f.rule(320, 8, 320, 422, { dash: 'dashed' });
  rows.forEach(([[hue, title, sub], [hostTitle, hostSub]], index) => {
    const y = 30 + index * 66;
    f.beat(index + 1);
    f.box({ x: 20, y, w: 284, h: 50, hue, title, sub });
    f.box({ x: 336, y, w: 284, h: 50, hue: 'grey', title: hostTitle, sub: hostSub });
    f.rule(304, y + 25, 336, y + 25);
  });
});
