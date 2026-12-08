'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-2-1', {
  height: 300,
  title: 'Los cuatro estados de una sandbox local',
  desc: 'Cuatro estados: absent, running, stopped y removed. sbx create y sbx run mueven una sandbox de absent a running. sbx stop y el auto-stop del daemon la mueven a stopped, y sbx run --name, sbx exec y sbx ports la devuelven a running. sbx rm y sbx prune mueven una sandbox stopped a removed, y sbx rm --force o sbx run --rm mueven una running allí. Las sandboxes nombradas son m101-demo y m101-demo-2 de la capture.',
}, f => {
  const absent = f.box({ x: 20, y: 70, w: 120, h: 64, hue: 'grey', dash: 'dashed', title: 'absent', sub: ['fuera de sbx ls'] });
  const running = f.box({ x: 240, y: 70, w: 140, h: 64, hue: 'amber', title: 'running', sub: ['m101-demo', 'm101-demo-2'] });
  const removed = f.box({ x: 500, y: 70, w: 120, h: 64, hue: 'grey', double: true, title: 'removed', sub: ['fuera de sbx ls'] });
  const stopped = f.box({ x: 240, y: 210, w: 140, h: 64, hue: 'amber', dash: 'dashed', title: 'stopped', sub: ['estado preservado'] });
  f.arrow(absent.right(), [running.x - 1, absent.cy], { style: 'state', label: 'sbx create', note: 'sbx run' });
  f.arrow(running.right(), [removed.x - 1, running.cy], { style: 'state', label: 'sbx rm --force', note: 'sbx run --rm' });
  f.arrow([262, running.y + running.h], [262, stopped.y - 1], { style: 'state', label: 'sbx stop', note: 'o auto-stop' });
  f.arrow([358, stopped.y], [358, running.y + running.h + 1], { style: 'state', label: 'sbx run --name', note: 'sbx exec, sbx ports' });
  f.path(`M${stopped.x + stopped.w} ${stopped.cy} H560 V${removed.y + removed.h + 1}`, { style: 'state' });
  f.text(470, stopped.cy - 6, 'sbx rm', { size: 11.5, hue: 'amber', anchor: 'middle', knock: true });
  f.text(470, stopped.cy + 15, 'sbx prune, solo stopped', { size: 11, serif: true, hue: 'ink-soft', anchor: 'middle', knock: true });
  f.text(20, 292, 'borde discontinuo: ninguna microVM corriendo · borde doble: no queda registro', { size: 11, serif: true, hue: 'ink-soft' });
});
