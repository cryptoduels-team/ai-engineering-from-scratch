'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-7-7', {
  height: 380,
  title: 'evaluate con upload_results=False en dos targets',
  desc: 'Dos columnas, una llamada a evaluate cada una, ambas con upload_results en False y un cliente que graba. A la izquierda el target es una función simple que suma dos números, sobre tres ejemplos, con el evaluador exact y el evaluador de resumen accuracy. Las filas puntuaron true, false y true, la accuracy fue 0.667, y el cliente no recibió ninguna petición. A la derecha el target es una ejecución de create_agent en Qwen3 4B sobre un ejemplo, con el evaluador same_answer. La respuesta 2 + 3 = 5. no coincidió con la referencia The sum is 5., así que la fila puntuó false, y el cliente recibió POST /runs 7 veces y PATCH 7 veces, porque evaluate corre el target dentro de tracing_context con enabled en local.',
}, f => {
  f.kicker(20, 20, 'un target función simple');
  f.kicker(330, 20, 'un target create_agent');
  const col = (x, title, sub, ev, rows, out) => {
    const data = f.box({ x, y: 32, w: 290, h: 46, hue: 'violet', title, sub, align: 'left' });
    const target = f.box({ x, y: 108, w: 290, h: 46, hue: 'grey', title: 'target en tracing_context', sub: 'enabled="local", puesto por evaluate', align: 'left' });
    const evals = f.box({ x, y: 178, w: 200, h: 58, hue: 'green', title: ev, sub: rows, align: 'left' });
    const sent = f.box({ x, y: 278, w: 290, h: 52, hue: out[0], title: out[1], sub: out[2], align: 'left' });
    f.arrow([x + 40, data.y + data.h], [x + 40, target.y - 1], { style: 'call' });
    f.arrow([x + 40, target.y + target.h], [x + 40, evals.y - 1], { style: 'reply' });
    f.path(`M${x + 250} ${target.y + target.h} V${sent.y - 1}`, { style: out[0] === 'rose' ? 'fail' : 'reply' });
    f.text(x + 244, 262, 'peticiones', { size: 11, serif: true, hue: 'ink-soft', anchor: 'end' });
  };
  col(20, '3 ejemplos: a + b', 'adder(), una respuesta mala a propósito', 'exact, then accuracy', ['true, false, true', 'accuracy 0.667'], ['grey', 'el client recibió 0 requests', 'nada salió del proceso']);
  col(330, '1 ejemplo: What is 2 + 3?', 'create_agent en Qwen3 4B', 'same_answer', 'false: 2 + 3 = 5.', ['rose', 'POST /runs 7, PATCH 7', 'las runs de LangChain del agent']);
  f.text(20, 362, 'Del kit, langsmith 0.14.17, con un cliente que graba cada petición.', { size: 11, serif: true, hue: 'ink-soft' });
});
