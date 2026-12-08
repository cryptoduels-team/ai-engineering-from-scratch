'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-2-3', {
  height: 345,
  title: 'El directorio de estado de sandboxd en macOS',
  desc: 'Dos raíces arriba: com.docker.sandboxes bajo Application Support, que contiene sandboxes/sandboxd con sandboxd.sock y daemon.log y sandboxes/agent-skills, y com.docker.sandboxes bajo Logs, que contiene sandboxes/auditkit con los archivos JSONL de auditoría. Abajo, el symlink ~/.sbx/run apunta al directorio de estado y contiene el socket ttrpc de containerd, y un cuadro atenuado muestra ~/.docker/sandboxes, el árbol del plugin de 2025.',
}, f => {
  const root = f.box({ x: 20, y: 30, w: 240, h: 50, hue: 'blue', title: 'com.docker.sandboxes/', sub: ['~/Library/Application Support/'] });
  const logs = f.box({ x: 385, y: 30, w: 240, h: 50, hue: 'teal', title: 'com.docker.sandboxes/', sub: ['~/Library/Logs/'] });
  const daemon = f.box({ x: 20, y: 120, w: 170, h: 64, hue: 'blue', title: 'sandboxes/sandboxd/', sub: ['sandboxd.sock', 'daemon.log'] });
  const skills = f.box({ x: 200, y: 120, w: 165, h: 64, hue: 'green', title: 'agent-skills/', sub: ['sandboxes/agent-skills/', 'skills compartidos'] });
  const audit = f.box({ x: 385, y: 120, w: 240, h: 64, hue: 'teal', title: 'sandboxes/auditkit/', sub: ['audit-<utc-timestamp>-', '<process-uuid>-<seq>.jsonl'] });
  f.path(`M${root.cx} 80 V100 H${daemon.cx} V120`, { style: 'call', hue: 'ink-mute', head: false });
  f.path(`M${root.cx} 100 H${skills.cx} V120`, { style: 'call', hue: 'ink-mute', head: false });
  f.path(`M${logs.cx} 80 V120`, { style: 'call', hue: 'ink-mute', head: false });
  const link = f.box({ x: 20, y: 220, w: 240, h: 64, hue: 'blue', dash: 'dashed', title: '~/.sbx/run', sub: ['symlink al directorio de estado', 'd/containerd/containerd.sock.ttrpc'] });
  f.path(`M20 65 H10 V${link.cy} H19`, { style: 'call', hue: 'ink-mute', dash: 'dashed' });
  f.box({ x: 385, y: 220, w: 240, h: 80, hue: 'grey', dash: 'dashed', title: '~/.docker/sandboxes/', sub: ['vm/<name>/, image-cache/', 'el plugin docker sandbox de 2025', 'borrado por docker sandbox reset'] });
  f.text(20, 330, 'borde discontinuo: un symlink, o el árbol del plugin que sbx no usa · teal: registros guardados', { size: 11, serif: true, hue: 'ink-soft' });
});
