'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-credential-path', {
  height: 456,
  title: 'De la tarjeta a una petición exigida y una aprobación dentro de la tarea',
  desc: 'Cinco pasos para el agente deployer. Paso uno: la tarjeta declara un esquema bearer y lo exige, y el platform team emite un token fuera de A2A. Paso dos: GetExtendedAgentCard sin token recibe HTTP 401 con un reto WWW-Authenticate. Paso tres: la misma llamada con el token obtiene la tarjeta extendida con una skill de rollback. Paso cuatro: un deploy en stream con el token detiene la tarea en TASK_STATE_AUTH_REQUIRED. Paso cinco: un operator aprueba en el deployer fuera de A2A y la tarea trabaja y se completa en el mismo stream.',
}, f => {
  const left = 20;
  const leftW = 236;
  const right = 340;
  const rightW = 280;
  const gapLabel = (left + leftW + right) / 2;

  f.kicker(left, 18, '1 · la tarjeta declara, el cliente obtiene');
  f.kicker(left, 122, '2 · HTTP comprueba antes de correr un método A2A');
  f.kicker(left, 282, '3 · la tarea pide más, fuera de A2A');

  f.beat(1);
  f.box({ x: left, y: 26, w: leftW, h: 68, hue: 'blue', title: 'tarjeta de deployer', sub: ['securitySchemes: bearer', 'httpAuthSecurityScheme, Bearer', 'securityRequirements: bearer'] });
  f.box({ x: right, y: 26, w: rightW, h: 68, hue: 'grey', title: 'platform team', sub: ['emite el token dpl_test_7c1e4b', 'fuera de A2A, antes de cualquier petición'] });

  f.beat(2);
  const noToken = f.box({ x: left, y: 130, w: leftW, h: 46, hue: 'violet', title: 'GetExtendedAgentCard', sub: 'sin header Authorization' });
  const refused = f.box({ x: right, y: 130, w: rightW, h: 46, hue: 'rose', title: 'HTTP 401 Unauthorized', sub: 'WWW-Authenticate: Bearer realm="deployer"' });
  f.arrow(noToken.right(), [refused.x - 1, noToken.cy], { style: 'fail', label: 'rechazada', labelX: gapLabel });

  f.beat(3);
  const withToken = f.box({ x: left, y: 196, w: leftW, h: 58, hue: 'violet', title: 'GetExtendedAgentCard', sub: ['Authorization: Bearer', 'dpl_test_7c1e4b'] });
  const card = f.box({ x: right, y: 196, w: rightW, h: 58, hue: 'blue', title: '200 OK, tarjeta extendida', sub: ['una skill más: rollback', 'visible solo para llamadores autenticados'] });
  f.arrow(withToken.right(), [card.x - 1, withToken.cy], { style: 'reply', label: 'aceptada', labelX: gapLabel });

  f.beat(4);
  const deploy = f.box({ x: left, y: 290, w: leftW, h: 58, hue: 'violet', title: 'SendStreamingMessage', sub: ['Deploy build 2026.10.06-1', 'a staging, con el token'] });
  const waiting = f.box({ x: right, y: 290, w: rightW, h: 58, hue: 'amber', dash: 'dashed', title: 'TASK_STATE_AUTH_REQUIRED', sub: ['la tarea ecf2dcb6 espera, stream abierto', 'un operator debe aprobar'] });
  f.arrow(deploy.right(), [waiting.x - 1, deploy.cy], { style: 'call', label: 'deploy', labelX: gapLabel });

  f.beat(5);
  const operator = f.box({ x: left, y: 384, w: leftW, h: 58, hue: 'grey', title: 'el operator aprueba', sub: ['POST /approve/ecf2dcb6', 'en el deployer, no en A2A'] });
  const done = f.box({ x: right, y: 384, w: rightW, h: 58, hue: 'amber', double: true, title: 'TASK_STATE_COMPLETED', sub: ['tras TASK_STATE_WORKING', 'en el mismo stream'] });
  f.path(`M${waiting.x + 40} ${waiting.y + waiting.h} V366 H${operator.x + operator.w / 2} V${operator.y - 1}`, { style: 'effect' });
  f.text(gapLabel, 360, 'el link de aprobación', { size: 11, serif: true, hue: 'ink-soft', anchor: 'middle' });
  f.arrow(operator.right(), [done.x - 1, operator.cy], { style: 'effect', label: 'reanuda', labelX: gapLabel });
});
