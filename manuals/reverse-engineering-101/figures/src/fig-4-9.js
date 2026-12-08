'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

const source = [
  'int percent_change(int before, int after) {',
  '    if (before == 0) return 0;',
  '    return (after - before) * 100 / before;',
  '}',
];
const pseudo = [
  'ulong _percent_change(ulong param_1,int param_2)',
  '{',
  '  uint uVar1;',
  '  int iVar2;',
  '  iVar2 = (int)param_1;',
  '  if (iVar2 != 0) {',
  '    uVar1 = 0;',
  '    if (iVar2 != 0) {',
  '      uVar1 = ((param_2 - iVar2) * 100) / iVar2;',
  '    }',
  '    param_1 = (ulong)uVar1;',
  '  }',
  '  return param_1;',
  '}',
];

module.exports = figure('fig-4-9', {
  height: 356,
  title: 'percent_change como se escribió y como se decompiló',
  desc: 'Dos bloques. El bloque superior es la fuente de C de cuatro líneas de percent_change en ledger.c. El bloque inferior es el pseudocódigo de Ghidra de catorce líneas de _percent_change tomado del registro analyze_function. Tres líneas están marcadas en rosa: el tipo de retorno ulong donde la ABI regresa cuatro bytes, la segunda prueba de iVar2 que repite un valor ya probado una vez, y el retorno de param_1, el registro entero, donde la fuente regresa un int.',
}, f => {
  f.kicker(20, 18, 'ledger.c · lo que escribiste');
  f.rect(20, 26, 600, 72, { fill: color('green-fill'), stroke: color('green-ink') });
  source.forEach((line, index) => f.text(32, 44 + index * 14, line, { size: 11 }));
  f.kicker(20, 122, 'pseudocódigo de ghidra 12.1.4 · _percent_change');
  f.rect(20, 130, 600, 216, { fill: color('paper'), stroke: color('violet-ink') });
  pseudo.forEach((line, index) => f.text(32, 148 + index * 14, line, { size: 11 }));
  const mark = (lineIndex, text) => {
    const y = 148 + lineIndex * 14;
    f.rule(360, y - 4, 384, y - 4, { hue: 'rose' });
    f.text(392, y, text, { size: 11, serif: true, hue: 'rose' });
  };
  mark(0, 'retorno ulong, la ABI dice 4 bytes');
  mark(7, 'segunda prueba de un valor ya probado');
  mark(12, 'regresa param_1, la fuente regresa int');
});