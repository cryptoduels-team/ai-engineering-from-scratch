'use strict';

const { figure } = require('../../../_shared/figkit.js');

const rows = [
  {
    where: ['blue', 'tarjeta de agente', '/.well-known/agent-card.json'],
    threat: ['tarjeta suplantada', 'mensajes van a su endpoint'],
    check: ['violet', 'verificar firmas', 'kid deployer-key-1, HTTPS'],
  },
  {
    where: ['green', 'parts en respuestas', 'review.json, test-log.txt'],
    threat: ['órdenes inyectadas', 'texto leído como órdenes'],
    check: ['violet', 'validar data parts', 'decidir con campos tipados'],
  },
  {
    where: ['green', 'parts de archivo y URL', 'refunds.diff, screenshot.png'],
    threat: ['archivos malos, SSRF', 'trae cualquier URL dado'],
    check: ['blue', 'revisar tipo y tamaño', 'validar URLs primero'],
  },
  {
    where: ['indigo', 'URL de webhook', 'localhost:41250/a2a-events'],
    threat: ['SSRF', 'posts a hosts internos'],
    check: ['blue', 'vetar hosts privados', 'o mantener una allowlist'],
  },
  {
    where: ['indigo', 'POST /a2a-events', 'llega una notificación'],
    threat: ['notificación falsa', 'actúa sobre un evento falso'],
    check: ['violet', 'revisar Authorization', 'y que el taskId sea tuyo'],
  },
  {
    where: ['teal', 'registros almacenados', 'historial, configs, logs'],
    threat: ['secretos en claro', 'hook_secret_91d2 devuelto'],
    check: ['blue', 'redactar, acotar', 'fijar política de retención'],
  },
];

module.exports = figure('fig-trust-boundaries', {
  height: 444,
  title: 'Fronteras de confianza en el kit',
  desc: 'Seis filas, una por lugar donde la data cruza entre partes en el kit, en el orden en que las encuentra el planner. Tarjeta de agente: una tarjeta suplantada manda mensajes a otro endpoint, así que el planner verifica firmas sobre HTTPS. Parts en respuestas como review.json: texto escrito como órdenes, así que el planner valida data parts y decide con campos tipados. Parts de archivo y URL: archivos malos, o un agente que obtiene cualquier URL que le den, así que el agente revisa tipo, tamaño y URLs. URL de webhook: SSRF, así que el agente rechaza hosts privados. Notificaciones entrantes: falsificación, así que el planner revisa Authorization y el id de tarea. Registros almacenados: secretos en claro, así que los agentes redactan, acotan lecturas y fijan retención.',
}, f => {
  const cols = [{ x: 20, w: 200 }, { x: 232, w: 188 }, { x: 432, w: 188 }];
  f.kicker(cols[0].x, 18, 'Dónde cruza la data');
  f.kicker(cols[1].x, 18, 'Amenaza');
  f.kicker(cols[2].x, 18, 'Chequeo');
  f.rect(232, 422, 14, 12, { hue: 'violet' });
  f.text(252, 432, 'el planner chequea', { size: 11, serif: true, hue: 'ink-soft' });
  f.rect(432, 422, 14, 12, { hue: 'blue' });
  f.text(452, 432, 'el agente remoto chequea', { size: 11, serif: true, hue: 'ink-soft' });
  rows.forEach((row, index) => {
    const y = 28 + index * 66;
    const [whereHue, whereTitle, whereSub] = row.where;
    const [threatTitle, threatSub] = row.threat;
    const [checkHue, checkTitle, checkSub] = row.check;
    f.beat(index + 1);
    f.box({ x: cols[0].x, y, w: cols[0].w, h: 50, hue: whereHue, title: whereTitle, sub: whereSub, titleSize: 12 });
    f.box({ x: cols[1].x, y, w: cols[1].w, h: 50, hue: 'rose', title: threatTitle, sub: threatSub, titleSize: 12 });
    f.box({ x: cols[2].x, y, w: cols[2].w, h: 50, hue: checkHue, title: checkTitle, sub: checkSub, titleSize: 12 });
    f.rule(cols[0].x + cols[0].w, y + 25, cols[1].x, y + 25);
    f.rule(cols[1].x + cols[1].w, y + 25, cols[2].x, y + 25);
  });
});
