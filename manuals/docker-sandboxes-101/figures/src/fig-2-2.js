'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-2-2', {
  height: 292,
  title: 'De una sandbox stopped a un template, un tar y una sandbox nueva',
  desc: 'Fila superior, de izquierda a derecha: la sandbox stopped m101-demo con su archivo marker, sbx template save escribe la imagen library/m101-tpl:v1 en el runtime image store, y --output la exporta como el archivo tar m101-tpl.tar en layout OCI. Fila inferior: sbx create --pull never -t m101-tpl:v1 crea m101-from-tpl desde el store, con el archivo marker presente, y una copia del tar llega a otro host donde sbx template load la importa.',
}, f => {
  f.kicker(20, 40, 'en el Mac de la grabación');
  const demo = f.box({ x: 20, y: 60, w: 150, h: 65, hue: 'blue', title: 'm101-demo', sub: ['sbx stop m101-demo', '/opt/marker-from-demo'] });
  const store = f.box({ x: 260, y: 60, w: 170, h: 65, hue: 'green', title: 'runtime image store', sub: ['library/m101-tpl:v1', 'flavor shell'] });
  const tar = f.box({ x: 490, y: 60, w: 130, h: 65, hue: 'green', title: 'm101-tpl.tar', sub: ['OCI layout', 'blobs/sha256/'] });
  const fresh = f.box({ x: 260, y: 200, w: 170, h: 65, hue: 'blue', title: 'm101-from-tpl', sub: ['sin mount del workspace', '/opt/marker-from-demo'] });
  const other = f.box({ x: 490, y: 200, w: 130, h: 65, hue: 'grey', title: 'otro host', sub: ['sbx template load', 'm101-tpl.tar'] });
  f.arrow(demo.right(), [store.x - 1, demo.cy], { style: 'write', label: 'template save', labelSize: 11, note: 'stop primero' });
  f.arrow(store.right(), [tar.x - 1, store.cy], { style: 'write', label: '--output', labelSize: 11, note: 'archivo tar' });
  f.arrow(store.bottom(), [store.cx, fresh.y - 1], { style: 'call', label: 'sbx create shell', note: '--pull never -t m101-tpl:v1' });
  f.arrow(tar.bottom(), [tar.cx, other.y - 1], { style: 'effect', label: 'copy', note: 'a mano' });
  f.text(20, 284, 'el load en otro host sigue el texto de ayuda y no está grabado', { size: 11, serif: true, hue: 'ink-soft' });
});
