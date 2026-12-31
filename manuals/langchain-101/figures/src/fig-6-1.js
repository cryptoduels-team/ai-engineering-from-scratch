'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-6-1', {
  height: 300,
  title: 'Dos escrituras a una llave en un paso',
  desc: 'Dos columnas. A la izquierda, tres tareas write_joke en un paso escriben cada una un chiste a la llave jokes, cuyo reducer es operator.add, y el estado termina con tres chistes sobre gatos, perros y lechuzas. A la derecha, los nodos a y b escriben ambos la llave value, que no tiene reducer, y la ejecución lanza InvalidUpdateError en key value porque la llave solo puede recibir un valor por paso.',
}, f => {
  f.kicker(20, 18, 'jokes, reducer operator.add');
  f.kicker(352, 18, 'value, sin reducer');
  f.rule(336, 8, 336, 262, { dash: 'dashed' });
  ['cats', 'dogs', 'owls'].forEach((subject, i) => {
    const x = 20 + i * 104;
    f.box({ x, y: 32, w: 96, h: 46, hue: 'indigo', title: 'write_joke', sub: `jokes: [${subject}]`, titleSize: 11.5, pad: 6 });
    f.path(`M${x + 48} 78 V96 H156 V112`, { style: 'write', head: i === 1 });
  });
  f.box({ x: 20, y: 114, w: 296, h: 44, hue: 'indigo', title: 'operator.add', sub: 'une las tres actualizaciones en un paso' });
  f.arrow([168, 158], [168, 189], { style: 'write' });
  f.box({ x: 20, y: 190, w: 296, h: 60, hue: 'teal', title: 'state: jokes, 3 elementos', sub: ['un chiste sobre gatos', 'un chiste sobre perros, uno sobre lechuzas'] });
  [['a', '"a"'], ['b', '"b"']].forEach(([node, value], i) => {
    const x = 352 + i * 140;
    f.box({ x, y: 32, w: 128, h: 46, hue: 'indigo', title: `nodo ${node}`, sub: `value: ${value}`, titleSize: 11.5, pad: 6 });
    f.path(`M${x + 64} 78 V96 H486 V112`, { style: 'fail', head: i === 0 });
  });
  f.box({ x: 352, y: 114, w: 268, h: 44, hue: 'grey', title: 'sin reducer', sub: 'LastValue toma una escritura por paso' });
  f.arrow([486, 158], [486, 189], { style: 'fail' });
  f.box({ x: 352, y: 190, w: 268, h: 60, hue: 'rose', title: 'InvalidUpdateError', sub: ["At key 'value': Can receive", 'only one value per step.'] });
  f.text(20, 282, 'Dos grafos, cada uno con escrituras paralelas a una llave en un paso. Una llave tiene reducer.', { size: 11, serif: true, hue: 'ink-soft' });
});
