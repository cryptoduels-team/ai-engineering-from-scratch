'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-3-5', {
  height: 330,
  title: 'Un prefijo por los tres niveles de HiCache',
  desc: 'Tres niveles de izquierda a derecha: L1 es el KV pool de GPU, L2 es memoria del host fijada y privada de la instancia, y L3 es un backend de almacenamiento como file, mooncake, hf3fs o nixl. Bajo write_through, un nodo se copia a L2 en su primer hit, y write_through_selective espera el segundo hit. La expulsión de L1 deja la copia del host. Un match posterior vuelve a cargar la parte del host en slots nuevos de GPU una capa por delante del cómputo. Un prefetch de almacenamiento se omite cuando el hit de L3 está bajo 256 tokens.',
}, f => {
  const l1 = f.box({ x: 20, y: 40, w: 150, h: 70, hue: 'green', title: 'L1 · pool de GPU', sub: ['memoria del device', 'peticiones y cache'] });
  const l2 = f.box({ x: 245, y: 40, w: 150, h: 70, hue: 'teal', title: 'L2 · host', sub: ['memoria pinned', 'solo una instancia'] });
  const l3 = f.box({ x: 470, y: 40, w: 150, h: 70, hue: 'teal', title: 'L3 · storage', sub: ['entre servidores', 'file, mooncake'] });
  f.kicker(20, 150, 'cuándo un prefijo recibe una copia del host');
  const rows = [
    ['write_through (default)', 'en su primer hit · threshold 1'],
    ['write_through_selective', 'en su segundo hit · threshold 2'],
    ['write_back', 'solo cuando L1 lo expulsa'],
  ];
  rows.forEach(([policy, rule], index) => {
    const y = 162 + index * 34;
    f.box({ x: 20, y, w: 230, h: 28, hue: 'amber', title: policy, titleSize: 12, align: 'left' });
    f.text(266, y + 19, rule, { size: 12, serif: true });
  });
  f.kicker(20, 282, 'prefetch de almacenamiento en v0.5.22');
  f.text(20, 304, 'se omite bajo 256 tokens coincidentes · para tras 1.0 s + 0.25 s por cada 1,024 tokens', { size: 11.5, serif: true, hue: 'ink-soft' });
  f.beat(1);
  f.arrow([l1.x + l1.w, 60], [l2.x - 1, 60], { style: 'write', label: 'copiar' });
  f.beat(2);
  f.arrow([l2.x + l2.w, 60], [l3.x - 1, 60], { style: 'write', label: 'respaldar' });
  f.beat(3);
  f.arrow([l3.x - 1, 96], [l2.x + l2.w + 1, 96], { style: 'reply', label: 'traer' });
  f.beat(4);
  f.arrow([l2.x - 1, 96], [l1.x + l1.w + 1, 96], { style: 'reply', label: 'cargar' });
});