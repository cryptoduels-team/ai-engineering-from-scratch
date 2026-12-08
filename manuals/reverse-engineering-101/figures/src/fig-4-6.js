'use strict';

const { figure } = require('../../../_shared/figkit.js');

const rows = [
  ['0x1000006a0', '_percent_change', '0x100000500 · 24 B', '0x100008118', 'delta 0x500'],
  [null, '_grade', '0x100000518 · 60 B', '0x10000811a', 'delta 0x18'],
  ['0x1000006bc', '_total', '0x100000554 · 52 B', '0x10000811b', 'delta 0x3c'],
  ['0x1000006ec', '_grade_label', '0x100000588 · 72 B', '0x10000811c', 'delta 0x34'],
];

module.exports = figure('fig-4-6', {
  height: 310,
  title: 'Cada referencia a las cuatro funciones del ledger',
  desc: 'Cuatro filas, una por función. En el centro, la función con su entrada y el tamaño de su cuerpo. A la izquierda, el sitio de llamada dentro de entry que la alcanza: 0x1000006a0 para _percent_change, 0x1000006bc para _total, 0x1000006ec para _grade_label, y ninguno para _grade porque su cuerpo se en línea en _grade_label. A la derecha, la entrada de LC_FUNCTION_STARTS que la referencia como datos: 0x100008118, 0x10000811a, 0x10000811b y 0x10000811c, con deltas ULEB128 de 0x500, 0x18, 0x3c y 0x34.',
}, f => {
  f.kicker(20, 18, 'sitios de llamada en entry');
  f.kicker(230, 18, 'función');
  f.kicker(420, 18, 'entradas LC_FUNCTION_STARTS');
  rows.forEach(([call, name, sub, start, delta], index) => {
    const y = 36 + index * 66;
    const fn = f.box({ x: 230, y, w: 180, h: 50, hue: 'violet', title: name, sub });
    if (call) {
      const site = f.box({ x: 20, y, w: 180, h: 50, hue: 'green', title: `entry ${call}`, sub: 'UNCONDITIONAL_CALL' });
      f.arrow(site.right(), [fn.x - 1, fn.cy], { style: 'call', packet: false });
    } else {
      f.box({ x: 20, y, w: 180, h: 50, hue: 'grey', dash: 'dashed', title: 'sin sitio de llamada', sub: 'en línea en _grade_label' });
    }
    const entry = f.box({ x: 440, y, w: 180, h: 50, hue: 'green', title: start, sub: `${delta} · DATA` });
    f.arrow(entry.left(), [fn.x + fn.w + 1, fn.cy], { style: 'call', packet: false });
  });
});