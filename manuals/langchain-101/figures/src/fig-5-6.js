'use strict';

const { figure } = require('../../../_shared/figkit.js');

const rows = [
  ['tuple', '(1, 2)', 'list', '[1, 2]', 'amber'],
  ['set de tuples', '{(1, 2), (3, 4)}', 'list de lists', '[[1, 2], [3, 4]]', 'amber'],
  ['frozenset de tuples', 'frozenset({(1, 2)})', 'list de lists', '[[1, 2]]', 'amber'],
  ['defaultdict', "{'k': [1]}", 'dict', 'sin default factory', 'amber'],
  ['Counter', "Counter('abca')", 'dict', 'sin métodos de Counter', 'amber'],
  ['OrderedDict', 'dos keys', 'dict', 'mismas keys y orden', 'amber'],
  ['datetime, ZoneInfo', 'Asia/Kolkata', 'datetime, offset fijo', '+05:30, sin reglas de zona', 'amber'],
  ['datetime, fold=1', 'America/New_York', 'datetime, offset fijo', 'fold 0, no iguales', 'amber'],
  ['clase plain', 'Plain(3)', 'TypeError', 'no serializable con msgpack', 'rose'],
];

module.exports = figure('fig-5-6', {
  height: 470,
  title: 'Qué devuelve un checkpoint para nueve valores',
  desc: 'Nueve filas, cada una va de un valor puesto en el estado a la izquierda a lo que get_state en SqliteSaver devolvió a la derecha. Una tuple volvió como una list. Un set y un frozenset de tuples volvieron como listas de listas. Un defaultdict, un Counter y un OrderedDict volvieron como un dict simple. Un datetime con zona ZoneInfo volvió con un offset fijo, y uno con fold 1 perdió el fold. Una instancia de una clase simple lanzó TypeError y no se guardó.',
}, f => {
  f.kicker(20, 20, 'puesto en el estado');
  f.kicker(372, 20, 'qué devolvió get_state');
  rows.forEach(([kind, example, result, after, hue], i) => {
    const y = 32 + i * 46;
    const left = f.box({ x: 20, y, w: 250, h: 38, hue: 'violet', title: kind, sub: example, align: 'left', titleSize: 12, pad: 10 });
    const right = f.box({ x: 372, y, w: 248, h: 38, hue, title: result, sub: after, align: 'left', titleSize: 12, pad: 10 });
    f.arrow(left.right(), [right.x - 1, left.cy], { style: hue === 'rose' ? 'fail' : 'reply' });
  });
  f.text(20, 460, 'Veinte otros valores volvieron con el mismo tipo y valor. El Mac, una ejecución cada uno.', { size: 11, serif: true, hue: 'ink-soft' });
});
