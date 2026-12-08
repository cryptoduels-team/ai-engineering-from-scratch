'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-5-2', {
  height: 330,
  title: 'Dos scopes de access policy, y los roles de cada uno',
  desc: 'Un árbol. Arriba, los bootstrap owners del flag --authz-bootstrap-owners siempre tienen owner en el scope global. Abajo, la access policy global llamada default otorga owner y viewer. Debajo de ella, dos atespaces llamados team-a y team-b tienen cada uno una access policy llamada default que otorga owner, editor y viewer. Los workers pertenecen al scope global. Los roles de sistema para atenet-router, atenet-egress, atelet, ate-controller y el pod ate-api-server vienen de certificados de pod y ninguna policy puede otorgarlos.',
}, f => {
  const boot = f.box({ x: 20, y: 24, w: 250, h: 56, hue: 'grey', title: '--authz-bootstrap-owners', sub: 'default: el ate-client compartido' });
  const global = f.box({ x: 20, y: 122, w: 250, h: 62, hue: 'blue', title: 'access policy global', sub: ['name: default', 'roles: owner, viewer'] });
  f.arrow(boot.bottom(), [boot.cx, global.y - 1], { style: 'call', label: 'siempre owner' });

  const a = f.box({ x: 20, y: 236, w: 180, h: 76, hue: 'blue', title: 'atespace team-a', sub: ['access policy default', 'owner, editor, viewer'] });
  const b = f.box({ x: 220, y: 236, w: 180, h: 76, hue: 'blue', title: 'atespace team-b', sub: ['access policy default', 'owner, editor, viewer'] });
  f.path(`M${global.x + 60} ${global.y + global.h} V${a.y - 1}`, { style: 'call' });
  f.path(`M${global.x + 200} ${global.y + global.h} V210 H${b.cx} V${b.y - 1}`, { style: 'call' });
  f.text(322, 206, 'un rol global vale', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(322, 222, 'en cada atespace', { size: 11, serif: true, hue: 'ink-soft' });

  const workers = f.box({ x: 310, y: 122, w: 130, h: 62, hue: 'violet', title: 'workers', sub: ['solo scope global'] });
  f.arrow(global.right(), [workers.x - 1, global.cy], { style: 'call' });

  f.kicker(470, 18, 'Roles de sistema');
  f.rect(460, 28, 160, 284, { hue: 'grey', dash: 'dashed' });
  const sys = [['atenet-router', 'reanuda actores', 'indigo'], ['atenet-egress', 'emite JWTs de actor', 'indigo'], ['atelet', 'lee egress policy', 'violet'], ['ate-controller', 'gestiona workers', 'blue'], ['ate-api-server', 'sidecars leen actores', 'blue']];
  sys.forEach(([title, sub, hue], index) => f.box({ x: 470, y: 38 + index * 48, w: 140, h: 44, hue, title, sub, titleSize: 12, pad: 6 }));
  f.text(540, 290, 'de certificados de pod', { size: 11, serif: true, hue: 'ink-soft', anchor: 'middle' });
  f.text(540, 305, 'ninguna policy los otorga', { size: 11, serif: true, hue: 'ink-soft', anchor: 'middle' });
});
