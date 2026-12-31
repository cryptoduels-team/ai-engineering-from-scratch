'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

const kits = [
  { x: 20, title: 'hello-kit, workload', sub: ['fixtures/kits/hello-kit', 'network-policy@2, runtime:', 'allow example.com'] },
  { x: 220, title: 'gh, mixin', sub: ['kitspec 2 example', 'network-policy@1 runtime allow', 'github.com, api.github.com,', 'uploads.github.com', 'credential@1: github, runtime,', 'GH_TOKEN proxyManaged'] },
  { x: 420, title: 'bounds, mixin', sub: ['kitcap network-policy@2 config', 'install: registry.npmjs.org', 'runtime: allow api.github.com', 'GET y HEAD en /repos/**', 'deny api.github.com DELETE', 'deny telemetry.example.com'] },
];

const grants = [
  ['runtime allow', ['example.com, github.com, uploads.github.com']],
  ['runtime allow', ['api.github.com, todo método y path (entrada acotada descartada, kitspec 9.5)']],
  ['runtime deny', ['api.github.com DELETE, telemetry.example.com (deny gana, kitcap)']],
  ['install allow', ['registry.npmjs.org (se cierra de nuevo antes de que', 'arranque el agente, kitspec 12)']],
  ['credential', ['github en runtime, GH_TOKEN proxyManaged, inject en api.github.com']],
];

module.exports = figure('fig-4-2', {
  height: 660,
  title: 'Tres kits se resuelven en un solo conjunto de grants',
  desc: 'Arriba: tres kits, el workload hello-kit capturado con un allow network-policy@2 para example.com, el mixin gh del ejemplo de la especificación con allows network-policy@1 y una credencial de GitHub, y un mixin que lleva el ejemplo de config network-policy@2 con un allow acotado y dos entradas deny. En medio: sbx resuelve el conjunto cerrado con exactamente un workload. Abajo: el conjunto de grants fusionado guardado en el lock, cinco filas de entradas allow, deny, install y credential. Al fondo: dos ramas para la siguiente versión de un kit. Una versión cuyos grants queden dentro del conjunto guardado se aplica en silencio. Una versión que elimina el deny sobre DELETE ensancha el conjunto y se detiene para pedir aprobación.',
}, f => {
  f.kicker(20, 18, 'los kits declarados');
  const boxes = kits.map(kit => f.box({ x: kit.x, y: 26, w: 200, h: 118, hue: 'green', title: kit.title, sub: kit.sub, pad: 8, titleSize: 12 }));

  const resolver = f.box({ x: 120, y: 190, w: 400, h: 48, hue: 'blue', title: 'sbx resuelve el conjunto (kitspec 5.3)', sub: 'conjunto cerrado, un workload, un provider por nombre' });
  boxes.forEach(box => f.path(`M${box.cx} 144 V166 H${resolver.cx} V189`, { style: 'call', hue: 'ink-mute', head: false }));
  f.arrow([resolver.cx, 238], [resolver.cx, 269], { style: 'write', label: 'el lock registra el conjunto de grants' });

  f.rect(20, 270, 600, 194, { fill: color('teal-fill'), stroke: color('teal-ink') });
  f.rect(23, 273, 594, 188, { fill: 'none', stroke: color('teal-ink') });
  f.text(32, 292, 'el conjunto de grants fusionado para la sandbox (kitspec 7.4)', { size: 12, weight: 700, hue: 'teal' });
  let rowY = 300;
  grants.forEach(([kind, value]) => {
    const lines = value;
    const h = lines.length > 1 ? 24 + (lines.length - 1) * 13 : 24;
    f.rect(32, rowY, 576, h, { fill: color('paper'), stroke: color('panel-edge') });
    f.text(40, rowY + 16, kind, { size: 11, hue: 'teal' });
    lines.forEach((line, row) => f.text(142, rowY + 16 + row * 13, line, { size: 11, serif: true }));
    rowY += h + 6;
  });

  f.text(330, 506, 'la siguiente versión de un kit', { size: 11, serif: true, hue: 'ink-soft', anchor: 'middle' });
  f.box({ x: 20, y: 514, w: 280, h: 64, hue: 'amber', title: 'queda dentro del conjunto', sub: ['un allow acotado sobre un host ya otorgado', 'se aplica en silencio (kitspec 7.4)'] });
  f.box({ x: 340, y: 514, w: 280, h: 64, hue: 'rose', title: 'elimina deny api.github.com DELETE', sub: ['una entrada deny eliminada es un ensanche', 'se detiene y pregunta antes de aplicarse'], titleSize: 12 });
  f.arrow([160, 468], [160, 513], { style: 'state', label: 'mismos grants' });
  f.arrow([480, 468], [480, 513], { style: 'fail', label: 'grants más amplios' });
  f.text(20, 604, 'Un kit no se otorga nada a sí mismo: cada fila la respondió el host. El lock juzga la versión siguiente.', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 622, 'De hello-kit/kit.yaml, kitspec 2, 5.3, 7.4 y 9.5, y kitcap network-policy@2 y credential@1.', { size: 11, serif: true, hue: 'ink-soft' });
});
