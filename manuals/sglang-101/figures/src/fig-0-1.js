'use strict';

const { figure } = require('../../../_shared/figkit.js');

const lanes = [
  { title: 'client', sub: 'script Python', hue: 'olive' },
  { title: 'tokenizador', sub: 'manager', hue: 'blue' },
  { title: 'scheduler', sub: 'loop', hue: 'blue' },
  { title: 'modelo', sub: 'MLX, Qwen3', hue: 'violet' },
  { title: 'detokenizador', sub: 'manager', hue: 'blue' },
  { title: 'macOS', sub: 'Metal, disco', hue: 'grey' },
];
const cx = index => 60 + index * 104;

const rows = [
  [0, 1, 'call', 'POST /v1/chat/completions', 'una llamada · tinta sólida'],
  [1, 2, 'event', 'TokenizedGenerateReqInput', 'un mensaje ZMQ · índigo punteado'],
  [2, 3, 'state', 'petición waiting a running', 'un cambio de estado · ámbar discontinuo'],
  [2, 3, 'model', 'prefill de 1 token nuevo, 2998 cacheados', 'cálculo del modelo · ciruela sólido'],
  [3, 5, 'effect', 'Metal memory limit 51.8 GB', 'un efecto externo · oliva discontinuo'],
  [3, 5, 'write', '9 archivos del modelo a la cache HF', 'una escritura durable · verde azulado'],
  [2, 4, 'event', 'BatchTokenIDOutput', 'un mensaje ZMQ · índigo punteado'],
  [1, 0, 'reply', '200 OK, cached_tokens 2998', 'una respuesta · tinta discontinua'],
  [3, 2, 'fail', 'Insufficient Memory at c=32', 'un fallo · rosa discontinuo'],
];

module.exports = figure('fig-0-1', {
  height: 520,
  title: 'Cómo leer una figura de secuencia en este manual',
  desc: 'Seis líneas de vida: el script del cliente, el manager del tokenizador, el scheduler, el modelo en MLX, el manager del detokenizador y macOS. Nueve filas numeradas usan los ocho estilos de flecha: POST /v1/chat/completions como una llamada en tinta sólida, TokenizedGenerateReqInput como un mensaje ZMQ índigo punteado, waiting a running como un cambio de estado ámbar discontinuo, un prefill de 1 token nuevo con 2998 cacheados como una llamada al modelo en ciruela sólido, el límite de memoria de Metal de 51.8 GB como un efecto externo oliva discontinuo, los archivos del modelo en la cache de Hugging Face como una escritura durable verde azulado, BatchTokenIDOutput como un mensaje índigo punteado, 200 OK con cached_tokens 2998 como una respuesta en tinta discontinua e Insufficient Memory en concurrencia 32 como un fallo rosa discontinuo.',
}, f => {
  lanes.forEach((lane, index) => {
    f.box({ x: cx(index), y: 8, w: 92, h: 40, hue: lane.hue, title: lane.title, sub: lane.sub, titleSize: 11, anchor: 'middle', pad: 3 });
    f.lifeline(cx(index), 48, 512);
  });
  rows.forEach(([from, to, style, label, note], index) => {
    const y = 84 + index * 48;
    f.beat(index + 1);
    f.step(16, y, index + 1, { hue: style === 'fail' ? 'rose' : undefined });
    const x1 = cx(from);
    let x2 = cx(to);
    if (from === to) x2 = x1 + 70;
    const labelX = from === to ? x1 + 90 : undefined;
    f.arrow([x1, y], [x2 + (x2 > x1 ? -1 : 1), y], { style, label, note, labelX });
  });
});