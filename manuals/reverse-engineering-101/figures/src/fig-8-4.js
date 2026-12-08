'use strict';

const { figure } = require('../../../_shared/figkit.js');

const observed = [
  { title: '_grade en 0x100000518, 60 bytes', sub: 'ev_41e8ca1c, procedure.body' },
  { title: 'división entre 10 vía 0x66666667', sub: 'ev_2c883c7b y ev_41e8ca1c, assembly' },
  { title: '5 entradas de 4 bytes en 0x1000007d0', sub: 'ev_41e8ca1c, cmp #0x4, ldr UXTW #0x2' },
  { title: 'una ref. DATA, sin arista de llamada', sub: 'ev_41e8ca1c y ev_644b3495, 0x10000811a' },
  { title: 'F D C B A en 0x100000770 a 778', sub: 'ev_ad37f574, 39 strings' },
];
const open = [
  { title: 'los cinco valores de la tabla', sub: 'read_bytes 0x1000007d0, length 20' },
  { title: '5 entradas de 8 bytes en 0x1000007e8', sub: 'read_bytes 0x1000007e8, length 40' },
  { title: 'la letra para un score de 95', sub: 'ambas tablas, luego _labels en 0x100004030' },
  { title: 'quién pasa un score a _grade_label', sub: 'analyze_function sobre entry' },
];

module.exports = figure('fig-8-4', {
  height: 290,
  title: 'Lo que la sesión observó, y lo que queda unknown',
  desc: 'Dos columnas. La columna izquierda lista cinco claims observed con sus ids de Evidence: _grade en 0x100000518 ocupa 60 bytes en ev_41e8ca1c, la división entre 10 a través de 0x66666667 en ev_2c883c7b y ev_41e8ca1c, cinco entradas de 4 bytes en 0x1000007d0 desde cmp #0x4 y ldr UXTW #0x2, una referencia DATA desde 0x10000811a y ninguna arista de llamada en ev_41e8ca1c y ev_644b3495, y las strings F D C B A en 0x100000770 a 0x100000778 en ev_ad37f574. La columna derecha lista cuatro filas open con la llamada que cerraría cada una: los cinco valores de la tabla necesitan read_bytes en 0x1000007d0 con length 20, las cinco entradas de 8 bytes en 0x1000007e8 necesitan read_bytes ahí con length 40, la letra para un score de 95 necesita ambas tablas y luego _labels en 0x100004030, y quién pasa un score a _grade_label necesita analyze_function sobre entry.',
}, f => {
  f.kicker(20, 18, 'observed, con su registro', { hue: 'teal' });
  f.kicker(336, 18, 'open, con la llamada que lo cierra', { hue: 'rose' });
  f.rule(320, 8, 320, 282, { dash: 'dashed' });
  observed.forEach((item, index) => {
    f.box({ x: 20, y: 30 + index * 50, w: 284, h: 42, hue: 'teal', title: item.title, sub: item.sub, titleSize: 12 });
  });
  open.forEach((item, index) => {
    f.box({ x: 336, y: 30 + index * 50, w: 284, h: 42, hue: 'rose', dash: 'dashed', title: item.title, sub: item.sub, titleSize: 12 });
  });
});