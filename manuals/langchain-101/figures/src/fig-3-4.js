'use strict';

const { figure } = require('../../../_shared/figkit.js');

const rows = [
  ['argumentos incorrectos', "{'command': {'command': 'ls'}}", 'ToolMessage, status error', 'el modelo lo intenta de nuevo', 'green'],
  ['nombre de tool desconocido', 'subtract, de un deploy anterior', 'ToolMessage, status error', 'el modelo responde en texto', 'green'],
  ['excepción, middleware', 'ToolErrorMiddleware', 'ToolMessage, status error', 'texto de on_error', 'green'],
  ['excepción, sin middleware', 'RuntimeError', 'invoke lanza', 'disk on fire', 'rose'],
];

module.exports = figure('fig-3-4', {
  height: 330,
  title: 'Qué le hace cada tipo de fallo de herramienta a una ejecución',
  desc: 'Cuatro filas, cada una va de un fallo a la izquierda a su resultado a la derecha. Argumentos incorrectos, como un comando de shell enviado como objeto en lugar de string, se vuelven un ToolMessage con status error y el modelo lo intenta de nuevo. Un nombre de herramienta desconocido, subtract de un deploy anterior, se vuelve un ToolMessage con status error, y el modelo responde en texto. Una excepción con ToolErrorMiddleware se vuelve un ToolMessage con status error que trae el texto de on_error. Una excepción sin middleware, RuntimeError disk on fire, se propaga fuera de invoke y termina la ejecución.',
}, f => {
  f.kicker(20, 20, 'el fallo');
  f.kicker(380, 20, 'qué recibe la ejecución');
  rows.forEach(([kind, example, result, after, hue], i) => {
    const y = 34 + i * 70;
    const left = f.box({ x: 20, y, w: 250, h: 52, hue: 'grey', title: kind, sub: example, align: 'left' });
    const right = f.box({ x: 380, y, w: 240, h: 52, hue, title: result, sub: after, align: 'left' });
    f.arrow(left.right(), [right.x - 1, left.cy], { style: hue === 'rose' ? 'fail' : 'reply' });
  });
  f.text(20, 322, 'Las tres primeras siguen hacia la siguiente llamada al modelo. La última termina la ejecución.', { size: 11, serif: true, hue: 'ink-soft' });
});
