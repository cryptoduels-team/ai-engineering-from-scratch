'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

const left = [
  ['identity', 'digests iguales', 'unchanged'],
  ['pseudocode', '272 a 272', 'unchanged'],
  ['assembly', '161 a 161', 'unchanged'],
  ['comments', '0 a 0', 'unchanged'],
  ['calls', '1 a 1', 'unchanged'],
  ['references', '3 a 3', 'unknown'],
  ['strings_names', '1 a 1', 'unchanged'],
  ['cfg', '3 a 3', 'unchanged'],
];
const right = [
  ['identity', 'digests iguales', 'unchanged'],
  ['pseudocode', '300 a 2904', 'changed'],
  ['assembly', '336 a 1866', 'changed'],
  ['comments', '0 a 0', 'unchanged'],
  ['calls', '1 a 1', 'unchanged'],
  ['references', '4 a 13', 'changed'],
  ['strings_names', '2 a 11', 'changed'],
  ['cfg', '5 a 16', 'changed'],
];

function column(f, x, kicker, head, hue, dash, rows) {
  f.kicker(x, 18, kicker);
  f.box({ x, y: 26, w: 290, h: 26, hue, dash, title: head, align: 'left', titleSize: 11.5, pad: 10 });
  rows.forEach(([dimension, counts, status], index) => {
    const y = 52 + index * 24;
    const changed = status === 'changed';
    const unknown = status === 'unknown';
    let stroke = color('panel-edge');
    if (changed) stroke = color('amber-ink');
    if (unknown) stroke = color('ink-mute');
    f.rect(x, y, 290, 24, { fill: changed ? color('amber-fill') : color('paper'), stroke, dash: unknown ? 'dashed' : undefined });
    f.text(x + 10, y + 16, dimension, { size: 11 });
    f.text(x + 112, y + 16, counts, { size: 11, hue: 'ink-soft' });
    f.text(x + 224, y + 16, status, { size: 11, weight: changed || unknown ? 700 : undefined, hue: changed ? 'amber' : 'ink-soft' });
  });
}

module.exports = figure('fig-5-6', {
  height: 300,
  title: 'compare_functions en dos funciones de las compilaciones -O1 y -O2',
  desc: 'Dos tablas con las ocho dimensiones de comparación. A la izquierda, _percent_change: identity, pseudocode de 272 a 272 puntos de código, assembly de 161 a 161, comments de 0 a 0, calls de 1 a 1, strings_names de 1 a 1 y cfg de 3 a 3 quedan unchanged, y references, de 3 a 3, queda unknown porque un extremo de referencia sin nombre no tiene identidad estable entre dos artefactos distintos, así que el estado es unknown. A la derecha, _total: identity, comments y calls quedan unchanged, mientras pseudocode crece de 300 a 2904 puntos de código, assembly de 336 a 1866, references de 4 a 13, strings_names de 2 a 11 y cfg de 5 a 16 bloques básicos, así que cinco dimensiones quedan changed y el estado es changed. Una nota explica por qué la fila de references es unknown.',
}, f => {
  column(f, 20, 'A · _percent_change, -O1 contra -O2', 'status unknown: 7 unchanged, 1 unknown', 'grey', 'dashed', left);
  column(f, 330, 'B · _total, -O1 contra -O2', 'status changed, 5 de 8 dimensiones', 'amber', undefined, right);
  f.text(20, 268, 'Los conteos son puntos de código para las dos dimensiones de texto e items para las demás.', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 284, 'La fila discontinua es unknown: endpoints sin nombre no tienen identidad entre dos artifacts.', { size: 11, serif: true, hue: 'ink-soft' });
});