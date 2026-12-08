'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-3-4', {
  height: 230,
  title: 'De 0x100000518 al file offset 1304',
  desc: 'Tres filas. El segmento __TEXT tiene vmaddr 0x100000000 y fileoff 0, así que la dirección menos vmaddr más fileoff es 0x518, que es 1304. La sección __text tiene dirección 0x100000500 y file_offset 1280, así que 1280 más 24 es 1304. La herramienta rea address_to_file_offset le pide a Ghidra su único source mapping y responde file_offset 1304, donde los bytes e8 cc 8c 52 codifican mov w8, #0x6667.',
}, f => {
  f.kicker(20, 18, 'lo que dice el archivo');
  f.kicker(340, 18, 'el offset');
  const rows = [
    [{ hue: 'green', title: 'segmento __TEXT', sub: 'vmaddr 0x100000000 · fileoff 0' }, { hue: 'grey', title: 'address - vmaddr + fileoff', sub: '0x100000518 - 0x100000000 + 0 = 0x518' }],
    [{ hue: 'green', title: 'sección __text', sub: 'address 0x100000500 · file_offset 1280' }, { hue: 'grey', title: 'file_offset + (address - addr)', sub: '1280 + (0x518 - 0x500) = 1280 + 24' }],
    [{ hue: 'violet', title: 'address_to_file_offset', sub: 'source mapping de Ghidra, exactamente uno' }, { hue: 'teal', title: 'file_offset 1304', sub: 'bytes e8 cc 8c 52 · mov w8, #0x6667' }],
  ];
  rows.forEach(([left, right], index) => {
    const y = 30 + index * 68;
    const a = f.box({ x: 20, y, w: 280, h: 50, ...left });
    const b = f.box({ x: 340, y, w: 280, h: 50, ...right });
    f.arrow(a.right(), [b.x - 1, a.cy], { style: index === 2 ? 'reply' : 'call', packet: false });
    if (index < 2) f.arrow([480, y + 50], [480, y + 67], { style: 'call', packet: false });
  });
});