'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-3-2', {
  height: 232,
  title: 'Dos comandos de layout en el Mac de la captura',
  desc: 'Izquierda: rea inspect-binary-layout sobre ledger-x86_64-O1.o llega al proveedor pwntools-elf, que responde capability_unavailable con category unsupported_provider porque su perfil solo soporta Linux x64, y el comando sale con exit 1. Derecha: rea inspect-macho sobre ledger-arm64-O1 llega al proveedor native-macos, que ejecuta lipo, otool, nm, dyld_info, dwarfdump y vtool, hallados vía xcrun, y devuelve un registro Evidence con 17 load commands y 4 segmentos, exit 0.',
}, f => {
  f.kicker(20, 18, 'A · inspect-binary-layout');
  f.kicker(336, 18, 'B · inspect-macho');
  f.rule(320, 8, 320, 224, { dash: 'dashed' });
  const left = [
    { hue: 'blue', title: 'rea inspect-binary-layout', sub: 'fixtures/ledger-x86_64-O1.o' },
    { hue: 'blue', title: 'provider pwntools-elf', sub: 'necesita Linux x64 y REA_PWNTOOLS_PYTHON' },
    { hue: 'rose', title: 'capability_unavailable', sub: 'unsupported_provider · exit 1', dash: 'dashed' },
  ];
  const right = [
    { hue: 'blue', title: 'rea inspect-macho', sub: 'fixtures/ledger-arm64-O1' },
    { hue: 'grey', title: 'otool nm dyld_info dwarfdump', sub: 'y lipo, vtool, hallados vía xcrun' },
    { hue: 'green', title: 'Evidence ev_497834aa', sub: '17 load commands · 4 segmentos · exit 0' },
  ];
  [[left, 20, ['call', 'fail']], [right, 336, ['call', 'reply']]].forEach(([column, x, styles]) => {
    column.forEach((item, index) => {
      const y = 30 + index * 70;
      f.box({ x, y, w: 284, h: 46, ...item });
      if (index < column.length - 1) f.arrow([x + 142, y + 46], [x + 142, y + 69], { style: styles[index], packet: false });
    });
  });
});