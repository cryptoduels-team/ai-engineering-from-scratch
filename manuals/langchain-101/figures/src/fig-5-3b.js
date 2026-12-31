'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const recorded = new Set(Object.keys(load(path.join(__dirname, '../../capture/lab/summary/crash-resume-x86.json')).keys.none.cells).map(cell => cell.split(' ')[2]));

const lanes = [
  { title: 'bucle del grafo', sub: 'Pregel', hue: 'indigo', x: 220 },
  { title: 'nodos', sub: 'tools, model', hue: 'indigo', x: 340 },
  { title: 'ledger', sub: 'PostgreSQL', hue: 'olive', x: 460 },
  { title: 'checkpointer', sub: 'dos savers', hue: 'teal', x: 580 },
];
const rows = [
  [0, 1, 'call', 'ejecuta charge', '1 before_tool'],
  [1, 2, 'effect', 'inserta, commit', '2 inside_tool'],
  [1, 0, 'reply', 'devuelve writes', '3 before_put_writes'],
  [0, 3, 'write', 'put_writes', '4 before_put'],
  [0, 3, 'write', 'put, el step', null],
  [0, 1, 'call', 'siguiente llamada al modelo', '5 after_tool'],
];

const drawn = rows.filter(row => row[4]).map(row => row[4].split(' ')[1]);
if (drawn.length !== recorded.size || drawn.some(name => !recorded.has(name))) throw new Error('fig-5-3b: the kill points differ from the lab summary');

module.exports = figure('fig-5-3b', {
  height: 470,
  title: 'Los cinco puntos de kill en el step de la herramienta',
  desc: 'Cuatro líneas de vida: el bucle del grafo, los nodos, el ledger de PostgreSQL fuera del grafo, y el checkpointer. Seis filas: el bucle ejecuta la herramienta charge, la herramienta inserta y hace commit de una fila del ledger, la herramienta devuelve sus escrituras, el bucle las guarda con put_writes, el bucle guarda el checkpoint del step con put, y el bucle inicia la siguiente llamada al modelo. Los puntos de kill están después de las filas 1, 2, 3, 4 y 6.',
}, f => {
  lanes.forEach(lane => {
    f.box({ x: lane.x, y: 8, w: 112, h: 40, hue: lane.hue, title: lane.title, sub: lane.sub, titleSize: 11.5, anchor: 'middle', pad: 3 });
    f.lifeline(lane.x, 48, 452);
  });
  f.kicker(20, 28, 'punto de kill');
  rows.forEach(([from, to, style, label, kill], i) => {
    const y = 84 + i * 62;
    f.beat(i + 1);
    const x1 = lanes[from].x;
    const x2 = lanes[to].x;
    f.arrow([x1, y], [x2 + (x2 > x1 ? -1 : 1), y], { style, label });
    if (kill) {
      const ky = y + 31;
      f.rule(160, ky, 630, ky, { hue: 'rose', dash: 'dashed', width: 1.2 });
      f.text(20, ky + 4, kill, { size: 11, hue: 'rose' });
    }
  });
});
