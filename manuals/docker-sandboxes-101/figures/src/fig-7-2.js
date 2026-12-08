'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-7-2', {
  height: 436,
  title: 'De Docker Home a un SIEM',
  desc: 'Fila superior: una política de organización escrita en Docker Home bajo AI Platform la toma sandboxd en menos de cinco minutos y la fusiona con la política local, cuyas 194 reglas allow quedan inactivas mientras sus reglas deny siguen activas. Segunda fila: el proxy decide una petición, example.com:443 desde m101-policy, con el motivo no applicable policies for op(action=net:connect:tcp, resource=net:domain:example.com:443), y la decisión AUDIT_DECISION_DENY. Tercera fila: el daemon escribe un registro en un archivo audit-<utc>-<uuid>-<seq>.jsonl bajo el directorio auditkit, y la rotación cierra el archivo cada 5 minutos, 1000 eventos o 50 MiB. Fila inferior: la entrega a Docker Cloud mantiene el registro buscable por 90 días y lo reenvía a un destino SIEM. Una nota dice que esta capture no tenía organización y no escribió ningún registro.',
}, f => {
  f.kicker(20, 18, 'de dónde vienen las reglas');
  const home = f.box({ x: 20, y: 30, w: 200, h: 58, hue: 'grey', title: 'Docker Home', sub: ['Network, Filesystem, MCP', 'políticas, scope org o equipo'] });
  const daemon = f.box({ x: 250, y: 30, w: 180, h: 58, hue: 'blue', title: 'sandboxd', sub: ['toma en <5 min', 'sbx policy reset lo fuerza'] });
  const local = f.box({ x: 480, y: 30, w: 140, h: 58, hue: 'teal', title: 'local-policy', sub: ['194 allow: muertas', 'deny: aún aplicadas'] });
  f.arrow(home.right(), [daemon.x - 1, home.cy], { style: 'call', label: 'pull' });
  f.arrow(local.left(), [daemon.x + daemon.w + 1, local.cy], { style: 'call', label: 'merge' });

  const decision = f.box({ x: 20, y: 130, w: 600, h: 64, hue: 'indigo', title: 'el proxy decide: example.com:443 desde m101-policy', sub: ['no applicable policies for op(action=net:connect:tcp,', 'resource=net:domain:example.com:443), decisión AUDIT_DECISION_DENY'] });
  f.arrow(daemon.bottom(), [daemon.cx, decision.y - 1], { style: 'call', label: 'reglas efectivas' });

  const audit = f.box({ x: 20, y: 232, w: 360, h: 64, hue: 'teal', title: 'audit-<utc>-<uuid>-<seq>.jsonl', sub: ['~/Library/Logs/com.docker.sandboxes/sandboxes/auditkit/', 'escrito por el daemon bajo política org impuesta'] });
  f.path(`M${decision.cx} ${decision.y + decision.h} V214 H${audit.cx} V${audit.y - 1}`, { style: 'write' });
  f.text(330, 219, 'un registro por decisión', { size: 11.5, hue: 'teal', knock: true });
  const rotate = f.box({ x: 440, y: 232, w: 180, h: 64, hue: 'amber', title: 'rotación', sub: ['cada 5 min, 1000 eventos,', 'o 50 MiB, .tmp a .jsonl'] });
  f.arrow(audit.right(), [rotate.x - 1, audit.cy], { style: 'state' });

  const cloud = f.box({ x: 20, y: 334, w: 290, h: 58, hue: 'grey', title: 'Docker Cloud delivery (default on)', sub: ['buscable 90 días, CSV hasta 1 000 000 filas', 'app.docker.com, AI Platform, Audit logs'] });
  const siem = f.box({ x: 330, y: 334, w: 290, h: 58, hue: 'grey', title: 'destino SIEM', sub: ['Splunk Cloud, Dynatrace, Datadog, Sumo Logic', 'requiere sbx 0.39.0 y cloud delivery'] });
  f.path(`M${audit.cx} ${audit.y + audit.h} V316 H${cloud.cx} V${cloud.y - 1}`, { style: 'effect' });
  f.text(210, 321, 'upload', { size: 11.5, hue: 'olive', knock: true });
  f.arrow(cloud.right(), [siem.x - 1, siem.cy], { style: 'effect' });

  f.text(20, 422, 'esta capture: sin organización, sin licencia, sin registro escrito (03-policy-org.txt)', { size: 11, serif: true, hue: 'ink-soft' });
});
