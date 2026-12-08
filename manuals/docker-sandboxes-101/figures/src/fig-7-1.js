'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-7-1', {
  height: 446,
  title: 'Qué se lleva sbx move a la cloud',
  desc: 'Fila superior, de izquierda a derecha: la sandbox local m101-demo se detiene y se captura como una template image, la imagen se sube, y una sandbox cloud nueva llamada moved-m101-demo más un sufijo arranca desde ella. Abajo, la columna izquierda lista lo que viaja dentro de la imagen: el filesystem de la sandbox, las reglas de red del kit, los puertos TCP publicados de nuevo bajo URLs cloud y las variables de entorno de la sandbox local. La columna derecha lista lo que se queda en el host: el bind mount, los secretos en el almacén de secretos de sbx, las reglas de política local y los procesos en marcha, con reglas HTTP activas de método pidiendo confirmación antes del move. Al fondo, el destino inicia un reloj TTL con default de una hora y techo de 24 horas.',
}, f => {
  f.kicker(20, 18, 'sbx move m101-demo --to cloud');
  const src = f.box({ x: 20, y: 30, w: 200, h: 58, hue: 'blue', title: 'm101-demo', sub: ['sandbox local bajo sandboxd', 'detenida mientras se captura'] });
  const img = f.box({ x: 260, y: 30, w: 160, h: 58, hue: 'green', title: 'template image', sub: ['fs de la sandbox', 'imagen OCI, pusheada'] });
  const dst = f.box({ x: 460, y: 30, w: 160, h: 58, hue: 'blue', title: 'moved-m101-demo', sub: ['más un sufijo único', 'id nuevo, forma chica'] });
  f.arrow(src.right(), [img.x - 1, src.cy], { style: 'write', label: 'capture' });
  f.arrow(img.right(), [dst.x - 1, img.cy], { style: 'call', label: 'upload' });

  f.kicker(20, 124, 'viaja dentro de la imagen', { hue: 'green' });
  f.kicker(330, 124, 'se queda en el host', { hue: 'grey' });
  const travels = [
    ['el filesystem del container', 'archivos, packages, estado del agente'],
    ['reglas de red del kit', 'example.org desde env-mixin (12-kit-add.txt)'],
    ['puertos TCP publicados', 'republicados bajo URLs HTTPS cloud'],
    ['variables de entorno', 'parte de la imagen local'],
  ];
  const stays = [
    ['bind mount del host', '$CAPTURE/fixtures/repo, fuera de la imagen'],
    ['secretos en el store de sbx', 'M101_RECV_KEY, el store cloud es aparte'],
    ['reglas de política local', 'reglas local:<uuid>, aplica política cloud'],
    ['procesos y memoria en marcha', 'el destino arranca de la imagen'],
  ];
  travels.forEach(([title, sub], index) => {
    f.box({ x: 20, y: 134 + index * 48, w: 290, h: 40, hue: 'green', title, sub, titleSize: 12 });
  });
  stays.forEach(([title, sub], index) => {
    f.box({ x: 330, y: 134 + index * 48, w: 290, h: 40, hue: 'grey', title, sub, titleSize: 12, dash: 'dashed' });
  });
  f.path(`M300 133 V110 H${img.cx} V89`, { style: 'write' });
  f.text(150, 106, 'copiado dentro de la imagen', { size: 11, serif: true, hue: 'ink-soft', knock: true });
  f.box({ x: 330, y: 326, w: 290, h: 40, hue: 'rose', title: 'reglas HTTP de método activas', sub: 'primero preguntan, --force deja el aviso', titleSize: 12, dash: 'dashed' });

  const ttl = f.box({ x: 20, y: 376, w: 600, h: 58, hue: 'amber', title: 'TTL en el destino', sub: ['default 1h del servidor, techo duro 24h desde la creación', '--on-timeout stop lo mantiene, delete lo quita, sbx --cloud ttl +2h lo extiende'] });
  f.path(`M${dst.cx} 89 V100 H632 V${ttl.y + 29} H621`, { style: 'state' });
  f.text(586, 112, 'arranca el reloj', { size: 11, hue: 'amber', anchor: 'middle', knock: true });
});
