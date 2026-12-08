'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-3-3b', {
  height: 330,
  title: 'Dos grupos del benchmark de prefijo compartido en un árbol',
  desc: 'Un radix tree con una raíz que tiene lock count 1 para siempre. Debajo, el nodo del system prompt del grupo 1 sostiene 2,048 tokens y tiene lock count 2, porque dos peticiones en curso lo usan. Se divide en dos hojas de 128 tokens de pregunta, cada una con lock count 1. Una segunda rama sostiene el system prompt del grupo 2 con lock count 0, así que está cacheado y se puede expulsar. La expulsión remueve hojas con lock count 0 primero, de la punta hacia la raíz.',
}, f => {
  f.beat(1);
  const root = f.box({ x: 250, y: 20, w: 140, h: 44, hue: 'grey', title: 'root', sub: ['lock 1 siempre'] });
  f.beat(2);
  const g1 = f.box({ x: 60, y: 110, w: 240, h: 52, hue: 'green', title: 'system prompt del grupo 1', titleSize: 12, sub: ['2,048 tokens · lock 2'] });
  f.line(root.cx - 30, root.y + root.h, g1.cx, g1.y, { style: 'call', head: false });
  f.beat(3);
  const qa = f.box({ x: 20, y: 216, w: 150, h: 52, hue: 'blue', title: 'pregunta A', sub: ['128 tokens · lock 1'] });
  const qb = f.box({ x: 190, y: 216, w: 150, h: 52, hue: 'blue', title: 'pregunta B', sub: ['128 tokens · lock 1'] });
  f.line(g1.cx - 40, g1.y + g1.h, qa.cx, qa.y, { style: 'call', head: false });
  f.line(g1.cx + 40, g1.y + g1.h, qb.cx, qb.y, { style: 'call', head: false });
  f.text(372, 236, 'match_prefix parte un nodo donde', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(372, 252, 'dos secuencias de tokens dejan de coincidir.', { size: 11, serif: true, hue: 'ink-soft' });
  f.beat(4);
  const g2 = f.box({ x: 360, y: 110, w: 240, h: 52, hue: 'green', dash: 'dashed', title: 'system prompt del grupo 2', titleSize: 12, sub: ['2,048 tokens · lock 0 · expulsable'] });
  f.line(root.cx + 30, root.y + root.h, g2.cx, g2.y, { style: 'call', head: false });
  f.beat(5);
  f.text(20, 300, 'Un lock count arriba de 0 protege todo el camino a la raíz. evict libera hojas con lock 0', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 318, 'primero, la de acceso más antiguo primero, y sube por la rama.', { size: 11, serif: true, hue: 'ink-soft' });
});