'use strict';

const { figure } = require('../../../_shared/figkit.js');

const lanes = [
  { x: 36, name: 'you, --exec', hue: 'grey' },
  { x: 196, name: 'root', hue: 'violet' },
  { x: 356, name: 'writer', hue: 'violet' },
  { x: 516, name: 'reviewer', hue: 'violet' },
];
const cx = index => lanes[index].x + 50;

const rows = [
  { y: 76, from: 0, to: 1, style: 'call', label: 'Pide al writer una sola frase', note: 'mensaje 1' },
  { y: 126, from: 1, to: 2, style: 'call', label: 'transfer_task', note: 'agent: writer, task, expected_output' },
  { y: 226, from: 2, to: 1, style: 'reply', label: 'MicroVMs are lightweight', note: 'la frase vuelve a root' },
  { y: 276, from: 1, to: 3, style: 'state', label: '{"agent": "reviewer"}', note: 'la sesión pasa a reviewer' },
  { y: 326, from: 3, to: 0, style: 'reply', label: 'APPROVED: MicroVMs are lightweight', note: 'responde reviewer' },
  { y: 376, from: 0, to: 3, style: 'call', label: 'Now hand the conversation to the reviewer.', note: 'mensaje 2' },
  { y: 426, from: 3, to: 0, style: 'reply', label: 'APPROVED: MicroVMs are lightweight', note: 'a root ya no se le pregunta' },
];

module.exports = figure('fig-5-4', {
  height: 456,
  title: 'Una delegación que regresa y un movimiento que se queda',
  desc: 'Cuatro líneas de vida: tú corriendo docker-agent run con exec, root, writer y reviewer desde team.yaml. El mensaje 1 le pide a root una sola frase del writer. Root llama transfer_task con agent writer, una tarea y un expected output; el writer corre en su propia sub-sesión que solo contiene la tarea, y su frase, MicroVMs are lightweight virtual machines, vuelve a root como la respuesta de la herramienta. Root luego llama la herramienta que mueve la sesión con agent reviewer, y reviewer responde APPROVED con la frase. El mensaje 2 va directo a reviewer, que responde igual, y a root ya no se le vuelve a preguntar.',
}, f => {
  for (const lane of lanes) {
    f.box({ x: lane.x, y: 10, w: 100, h: 30, hue: lane.hue, title: lane.name, titleSize: 11.5 });
    f.lifeline(lane.x + 50, 40, 444);
  }
  rows.forEach((row, index) => {
    f.beat(index + 1);
    f.step(18, row.y, index + 1, { hue: row.style === 'state' ? 'amber' : undefined });
    const x1 = cx(row.from);
    const x2 = cx(row.to);
    f.arrow([x1, row.y], [x2 + (x2 > x1 ? -1 : 1), row.y], { style: row.style, label: row.label, note: row.note });
    if (index === 1) f.box({ x: 351, y: 150, w: 110, h: 46, hue: 'amber', title: 'sub-sesión', titleSize: 12, sub: ['solo la tarea'] });
  });
});
