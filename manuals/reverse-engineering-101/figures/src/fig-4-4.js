'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

const entry = [
  '0x100000518: mov w8, #0x6667',
  '0x10000051c: movk w8, #0x6666, LSL #16',
  '0x100000520: smull x8, w0, w8',
  '0x100000524: lsr x9, x8, #0x3f',
  '0x100000528: asr x8, x8, #0x22',
  '0x10000052c: add w8, w8, w9',
  '0x100000530: sub w8, w8, #0x6',
  '0x100000534: cmp w8, #0x4',
  '0x100000538: b.hi 0x10000054c',
];
const table = [
  '0x10000053c: adrp x9, 0x100000000',
  '0x100000540: add x9, x9, #0x7d0',
  '0x100000544: ldr w0, [x9, w8, UXTW #0x2]',
  '0x100000548: ret',
];
const fallback = [
  '0x10000054c: mov w0, #0x0',
  '0x100000550: ret',
];

module.exports = figure('fig-4-4', {
  height: 350,
  title: 'Los tres bloques básicos de _grade',
  desc: 'Un grafo de flujo de control de tres bloques tomado de la faceta basic_blocks. El bloque de entrada de 0x100000518 a 0x10000053c guarda nueve instrucciones: la constante 0x66666667, la multiplicación con signo y los shifts que dividen entre diez, la sustracción de 6 y la comparación con 4 seguida de b.hi. Un sucesor es el bloque de tabla en 0x10000053c, que forma la dirección 0x1000007d0, carga una palabra de 32-bit y regresa. El otro es el bloque por defecto en 0x10000054c, que regresa cero. Ninguno de los dos bloques hoja tiene sucesor.',
}, f => {
  const block = (x, y, w, lines, kicker) => {
    f.rect(x, y, w, lines.length * 14 + 34, { fill: color('paper'), stroke: color('violet-ink') });
    f.kicker(x + 12, y + 16, kicker);
    lines.forEach((line, index) => f.text(x + 12, y + 32 + index * 14, line, { size: 11 }));
  };
  block(120, 20, 400, entry, 'bloque 0x100000518 a 0x10000053c');
  f.arrow([170, 180], [170, 239], { style: 'call', label: 'b.hi no tomado', note: 'índice 0 a 4', packet: false });
  f.arrow([470, 180], [470, 239], { style: 'call', label: 'b.hi tomado', note: 'índice mayor que 4', packet: false });
  block(20, 240, 300, table, 'bloque 0x10000053c · lectura de tabla');
  block(340, 240, 280, fallback, 'bloque 0x10000054c · default');
  f.text(20, 342, 'sucesores según basic_blocks: 0x518 → 0x53c y 0x54c · 0x53c → ninguno · 0x54c → ninguno', { size: 11, serif: true, hue: 'ink-soft' });
});