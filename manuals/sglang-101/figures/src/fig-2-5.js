'use strict';

const { figure } = require('../../../_shared/figkit.js');

const lanes = [
  { x: 80, name: 'client', hue: 'olive' },
  { x: 240, name: 'TokenizerManager', hue: 'blue' },
  { x: 400, name: 'scheduler', hue: 'blue' },
  { x: 560, name: 'detokenizador', hue: 'blue' },
];

const rows = [
  [0, 1, 'call', 'POST, stream true'],
  [1, 2, 'event', 'petición tokenizada'],
  [2, 3, 'event', 'ids de token nuevos'],
  [3, 1, 'event', 'texto nuevo'],
  [1, 0, 'event', 'SSE chunk'],
  [2, 2, 'state', 'guarda un posible prefijo de stop'],
  [2, 2, 'state', 'stop string coincidente, finish'],
  [2, 3, 'event', 'últimos ids, finish_reason stop'],
  [3, 1, 'event', 'texto con el stop recortado'],
  [1, 0, 'reply', 'último chunk, luego [DONE]'],
];

module.exports = figure('fig-2-5', {
  height: 492,
  title: 'Una petición en stream con un stop string',
  desc: 'Cuatro líneas de vida: client, TokenizerManager, scheduler y detokenizador. El cliente envía una petición en streaming, el scheduler manda ids de token al detokenizador, que devuelve texto al cliente como chunks SSE. El scheduler retiene el texto cuya cola podría iniciar un stop string, luego encuentra el stop string y termina, y el detokenizador recorta el texto del stop antes del último chunk.',
}, f => {
  for (const lane of lanes) {
    f.box({ x: lane.x, y: 10, w: 140, h: 30, hue: lane.hue, title: lane.name, titleSize: 12, anchor: 'middle' });
    f.lifeline(lane.x, 40, 484);
  }
  rows.forEach(([from, to, style, label], index) => {
    const y = 76 + index * 41;
    f.step(20, y, index + 1);
    const x1 = lanes[from].x;
    const x2 = lanes[to].x;
    if (from === to) {
      f.dot(x1, y, { hue: 'amber', r: 4 });
      f.text(x1 + 12, y + 4, label, { size: 11, hue: 'amber', knock: true });
      return;
    }
    f.arrow([x1, y], [x2 + (x2 > x1 ? -1 : 1), y], { style, label, labelX: (x1 + x2) / 2 });
  });
});