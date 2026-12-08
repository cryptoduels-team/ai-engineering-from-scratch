'use strict';

const { figure } = require('../../../_shared/figkit.js');

const trainer = 110;
const server = 500;
const rows = [
  ['call', 'POST /pause_generation', 'modo retract: las peticiones en curso vuelven a la cola'],
  ['call', 'POST /begin_weight_update', 'capas preparadas para writes en formato checkpoint'],
  ['call', 'POST /update_weights_from_distributed', 'un bucket: nombres, dtypes y shapes'],
  ['event', 'NCCL broadcast desde el rank 0', 'repite las filas 3 y 4 por cada bucket'],
  ['call', 'POST /end_weight_update', 'las capas cuantizadas se reempacan una vez'],
  ['call', 'POST /update_weight_version', 'los tokens posteriores llevan la nueva versión'],
  ['call', 'POST /continue_generation', 'las peticiones retractadas hacen prefill de nuevo'],
];

module.exports = figure('fig-7-2', {
  height: 400,
  title: 'Un update de pesos entre Miles y SGLang',
  desc: 'El rank 0 de Miles pausa SGLang en modo retract, abre una sesión de weight update, manda cada bucket como una descripción HTTP seguida de un NCCL broadcast, cierra la sesión para que las capas cuantizadas se reempaquen una vez, fija la nueva versión de pesos y reanuda la generación.',
}, f => {
  f.box({ x: trainer, y: 10, w: 150, h: 30, hue: 'grey', title: 'Miles rank 0', titleSize: 12, anchor: 'middle' });
  f.box({ x: server, y: 10, w: 150, h: 30, hue: 'blue', title: 'SGLang server', titleSize: 12, anchor: 'middle' });
  f.lifeline(trainer, 40, 390);
  f.lifeline(server, 40, 390);
  rows.forEach(([style, label, note], index) => {
    const y = 78 + index * 44;
    f.beat(index + 1);
    f.step(24, y, index + 1, { hue: style === 'event' ? 'indigo' : 'ink' });
    f.arrow([trainer, y], [server - 1, y], { style, label, note, labelX: (trainer + server) / 2 });
  });
});
