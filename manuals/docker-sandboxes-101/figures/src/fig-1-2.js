'use strict';

const { figure } = require('../../../_shared/figkit.js');

const left = [
  { hue: 'grey', title: 'escribes', sub: 'sbx run docker-agent ~/my-project' },
  { hue: 'blue', title: 'sbx crea la sandbox', sub: 'docker/sandbox-templates:docker-agent' },
  { hue: 'violet', title: 'comando de arranque adentro', sub: 'docker-agent run --yolo' },
  { hue: 'green', title: 'archivo de agente', sub: 'config del proyecto solo en el workspace' },
  { hue: 'indigo', title: 'red', sub: 'la política sbx de la sandbox' },
  { hue: 'grey', title: 'en este manual', sub: 'docs únicamente, sin capture', dash: 'dashed' },
];
const right = [
  { hue: 'grey', title: 'escribes', sub: 'docker-agent run --sandbox agent.yaml' },
  { hue: 'blue', title: 'docker-agent maneja sbx', sub: 'docker/docker-agent-sbx-templates:latest' },
  { hue: 'violet', title: 'binario del agente adentro', sub: 'docker-agent version main' },
  { hue: 'green', title: 'archivo de agente', sub: 'su directorio montado ro, kit ro' },
  { hue: 'indigo', title: 'red', sub: 'política sbx, más models.dev y hosts allow' },
  { hue: 'grey', title: 'en este manual', sub: 'la run grabada' },
];

module.exports = figure('fig-1-2', {
  height: 412,
  title: 'Dos maneras de arrancar docker-agent en una sandbox',
  desc: 'Dos columnas, una por ruta de arranque. Izquierda: sbx run docker-agent sobre un directorio de proyecto, donde sbx crea la sandbox desde docker/sandbox-templates:docker-agent, arranca docker-agent run --yolo adentro, lee solo la config del proyecto en el workspace y aplica la política sbx; este manual no tiene capture de esa ruta. Derecha: docker-agent run --sandbox agent.yaml, donde el docker-agent del host maneja sbx con docker/docker-agent-sbx-templates:latest, el binario adentro reporta version main, el directorio del archivo de agente y el kit se montan read-only, y se abren models.dev y los hosts allow de la sandbox; grabada en la capture.',
}, f => {
  f.text(20, 20, 'A · sbx run docker-agent', { size: 12, weight: 700, hue: 'blue' });
  f.text(336, 20, 'B · docker-agent run --sandbox', { size: 12, weight: 700, hue: 'violet' });
  f.rule(320, 8, 320, 404, { dash: 'dashed' });
  [[left, 20], [right, 336]].forEach(([column, x]) => {
    column.forEach((item, index) => {
      f.box({ x, y: 32 + index * 62, w: 284, h: 50, titleSize: 12, ...item });
    });
  });
});
