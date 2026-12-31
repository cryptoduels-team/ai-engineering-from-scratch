'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const data = load(path.join(__dirname, '../../capture/lab/summary/replay-fork-mac.json'));
const byId = Object.fromEntries(data.tree.map(node => [node.id, node]));
const children = id => data.tree.filter(node => node.parent === id);
const label = node => `step ${node.step}, ${node.source}`;
const sub = node => `x = ${node.x === null ? 'null' : node.x}, next ${node.next.length ? node.next.join(', ') : 'ninguno'}`;

module.exports = figure('fig-6-6', {
  height: 400,
  title: 'Tres ramas de un thread',
  desc: `Un árbol de los ${data.tree.length} checkpoints de un thread. La primera ejecución guardó los pasos -1 a 3 con x de none a 3. Desde el checkpoint en el paso 1, cuyo siguiente nodo es b, una reproducción agregó un checkpoint fork en el paso 2 con x 1 y dos checkpoints loop que terminan con x 3. update_state en el mismo checkpoint agregó un checkpoint update en el paso 2 con x 100, y la ejecución desde él terminó con x 102. Cada checkpoint viejo se quedó.`,
}, f => {
  const box = (node, cx, y, hue) => f.box({ x: cx, y, w: 176, h: 42, hue, title: label(node), sub: sub(node), anchor: 'middle', titleSize: 12 });
  const trunk = ['c0', 'c1', 'c2'];
  trunk.forEach((id, i) => {
    box(byId[id], 320, 12 + i * 60, 'teal');
    if (i) f.line(320, 12 + i * 60 - 18, 320, 12 + i * 60 - 1, { style: 'write' });
  });
  const branches = children('c2').sort((a, b) => ['loop', 'fork', 'update'].indexOf(a.source) - ['loop', 'fork', 'update'].indexOf(b.source));
  const xs = [112, 320, 528];
  const names = ['la primera run', 'el replay', 'update_state'];
  branches.forEach((head, i) => {
    f.path(`M320 ${12 + 2 * 60 + 42} V178 H${xs[i]} V${200 - 1}`, { style: 'write' });
    f.text(xs[i], 192, names[i].toUpperCase(), { size: 11, spacing: 1.2, hue: 'ink-mute', anchor: 'middle', knock: true });
    let node = head;
    let y = 200;
    while (node) {
      const hue = node.source === 'fork' ? 'amber' : node.source === 'update' ? 'violet' : 'teal';
      box(node, xs[i], y, hue);
      const next = children(node.id)[0];
      if (next) f.line(xs[i], y + 42, xs[i], y + 59, { style: 'write' });
      node = next;
      y += 60;
    }
  });
  f.text(20, 392, 'Cada caja es un checkpoint de una ejecución en el Mac. Los checkpoints viejos nunca se eliminan.', { size: 11, serif: true, hue: 'ink-soft' });
});
