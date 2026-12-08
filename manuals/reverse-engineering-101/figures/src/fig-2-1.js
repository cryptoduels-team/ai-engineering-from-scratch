'use strict';

const { figure } = require('../../../_shared/figkit.js');

const gates = [
  ['Una copia lícita', 'U.S.C. 1201(f)(1) · 2009/24/EC Art. 6(1)(a)'],
  ['Un propósito que la ley nombra', 'interop., estudio, corrección de errores'],
  ['Ningún otro camino a los hechos', '1201(f)(1), Art. 6(1)(b), Sega: sin otro medio'],
  ['Solo las partes que necesitas', 'Art. 6(1)(c) · C-13/20: en la medida necesaria'],
  ['Tu propia expresión al final', 'Art. 6(2)(c), Sega, Connectix: sin código ajeno'],
];

module.exports = figure('fig-2-1', {
  height: 420,
  title: 'Cinco preguntas antes del primer comando',
  desc: 'Cinco preguntas en una columna a la izquierda, cada una con su estatuto o decisión: una copia lícita bajo 17 U.S.C. 1201(f)(1) y el Artículo 6(1)(a) de la Directiva 2009/24/EC, un propósito que la ley nombra como la interoperabilidad, el estudio, la corrección de errores o un test autorizado, ningún otro camino a los hechos bajo 1201(f)(1), el Artículo 6(1)(b) y Sega, solo las partes que necesitas bajo el Artículo 6(1)(c) y C-13/20, y tu propia expresión al final bajo el Artículo 6(2)(c), Sega y Connectix. Una flecha discontinua rosa desde cada pregunta lleva a la caja no: pare, busca autorización primero, README, Disclaimer. Una flecha sólida hacia abajo desde la última pregunta lleva a la caja verde sí, cinco veces: analizar, que nombra ledger.c, ledger-main.c, js-app y ledger.wat, los programas escritos para este manual.',
}, f => {
  f.kicker(20, 18, 'cinco preguntas, en orden');
  const stop = f.box({ x: 440, y: 26, w: 180, h: 300, hue: 'rose', dash: 'dashed', title: 'no: pare', sub: ['busca autorización primero', 'README, Disclaimer', 'rea no pregunta esto'] });
  gates.forEach(([title, sub], index) => {
    const y = 26 + index * 64;
    const gate = f.box({ x: 20, y, w: 300, h: 44, hue: 'grey', title, sub, titleSize: 12, pad: 10 });
    f.arrow(gate.right(), [stop.x - 1, gate.cy], { style: 'fail', label: 'no' });
    if (index < gates.length - 1) f.arrow(gate.bottom(), [gate.cx, y + 63], { style: 'call', label: 'sí' });
  });
  f.arrow([170, 326], [170, 349], { style: 'call', label: 'sí' });
  f.box({ x: 20, y: 350, w: 300, h: 56, hue: 'green', title: 'sí, cinco veces: analizar', sub: ['ledger.c, ledger-main.c, js-app, ledger.wat', 'escritos para este manual'], titleSize: 12 });
});