'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

const rows = [
  ['EXTERNAL:0x1', '___stack_chk_fail', '', 'externa · libSystem.B.dylib', 'grey'],
  ['EXTERNAL:0x2', '_atoi', '', 'externa · libSystem.B.dylib', 'grey'],
  ['EXTERNAL:0x3', '_fwrite', '', 'externa · libSystem.B.dylib', 'grey'],
  ['EXTERNAL:0x4', '_printf', '', 'externa · libSystem.B.dylib', 'grey'],
  ['0x100000500', '_percent_change', '24 B', 'cuerpo 0x500 a 0x517, ledger.c', 'green'],
  ['0x100000518', '_grade', '60 B', 'cuerpo 0x518 a 0x553, ledger.c', 'green'],
  ['0x100000554', '_total', '52 B', 'cuerpo 0x554 a 0x587, ledger.c', 'green'],
  ['0x100000588', '_grade_label', '72 B', 'cuerpo 0x588 a 0x5cf, ledger.c', 'green'],
  ['0x1000005d0', 'entry', '368 B', 'cuerpo 0x5d0 a 0x73f · LC_MAIN', 'green'],
  ['0x100000740', '___stack_chk_fail', '12 B', 'thunk a EXTERNAL:0x1 en __stubs', 'violet'],
  ['0x10000074c', '_atoi', '12 B', 'thunk a EXTERNAL:0x2 en __stubs', 'violet'],
  ['0x100000758', '_fwrite', '12 B', 'thunk a EXTERNAL:0x3 en __stubs', 'violet'],
  ['0x100000764', '_printf', '12 B', 'thunk a EXTERNAL:0x4 en __stubs', 'violet'],
];

module.exports = figure('fig-4-3', {
  height: 400,
  title: 'Los trece procedimientos de ledger-arm64-O1',
  desc: 'Trece filas ordenadas por dirección. Cuatro funciones externas de EXTERNAL:0x1 a 0x4 de libSystem. Cinco funciones internas en __text: _percent_change en 0x100000500 con 24 bytes, _grade en 0x100000518 con 60, _total en 0x100000554 con 52, _grade_label en 0x100000588 con 72 y entry en 0x1000005d0 con 368. Cuatro thunks de 12 bytes cada uno en __stubs desde 0x100000740, cada uno resuelto a una externa. Los cuerpos internos suman 576 bytes, el tamaño de __text.',
}, f => {
  f.kicker(20, 18, 'dirección');
  f.kicker(150, 18, 'nombre');
  f.kicker(330, 18, 'cuerpo');
  f.kicker(410, 18, 'clasificación');
  rows.forEach(([address, name, body, kind, hue], index) => {
    const y = 28 + index * 26;
    f.rect(20, y, 600, 26, { fill: color(`${hue}-fill`), stroke: color('panel-edge') });
    f.text(28, y + 17, address, { size: 11 });
    f.text(150, y + 17, name, { size: 11, weight: 700 });
    if (body) f.text(330, y + 17, body, { size: 11 });
    f.text(410, y + 17, kind, { size: 11, serif: true, hue: 'ink-soft' });
  });
  f.text(20, 390, 'cuerpos internos 24 + 60 + 52 + 72 + 368 = 576 bytes, el tamaño de __text · stubs 4 × 12 = 48 bytes', { size: 11, serif: true, hue: 'ink-soft' });
});