'use strict';

const { figure } = require('../../../_shared/figkit.js');

const lanes = [
  { x: 100, title: 'planner', sub: 'agente cliente', hue: 'violet' },
  { x: 350, title: 'deployer', sub: 'agente remoto', hue: 'blue' },
  { x: 556, title: 'operator', sub: 'fuera de A2A', hue: 'grey' },
];

const rows = [
  [0, 1, 'call', 'SendStreamingMessage', 'despliega 2026.10.06-1 a staging'],
  [1, 0, 'event', 'task, TASK_STATE_SUBMITTED', 'frame 1'],
  [1, 0, 'event', 'TASK_STATE_WORKING', 'frame 2: preparando build'],
  [1, 0, 'event', 'TASK_STATE_AUTH_REQUIRED', 'frame 3: link a /approve/ecf2dcb6'],
  [2, 1, 'effect', 'POST /approve/ecf2dcb6', 'la aprobación, fuera de A2A'],
  [1, 2, 'reply', '200, approved: true', 'HTTP simple'],
  [1, 0, 'event', 'TASK_STATE_WORKING', 'frame 4: aprobado por un operator'],
  [1, 0, 'event', 'artifactUpdate', 'frame 5: deploy-report.json'],
  [1, 0, 'event', 'TASK_STATE_COMPLETED', 'frame 6, y el stream cierra'],
];

module.exports = figure('fig-auth-required', {
  height: 468,
  title: 'Un despliegue que espera a un operator',
  desc: 'Una secuencia con tres líneas de vida: el planner, el agente deployer y un operator fuera de A2A. El planner abre un stream con SendStreamingMessage. Los frames 1 a 3 llevan la tarea en TASK_STATE_SUBMITTED, TASK_STATE_WORKING y TASK_STATE_AUTH_REQUIRED con un link de aprobación. El stream queda abierto sin frames mientras el operator hace POST al endpoint de aprobación por HTTP simple. Luego los frames 4 a 6 llevan TASK_STATE_WORKING, el artifact deploy-report.json y TASK_STATE_COMPLETED, y el stream cierra.',
}, f => {
  for (const lane of lanes) {
    f.box({ x: lane.x, y: 8, w: 150, h: 38, hue: lane.hue, title: lane.title, sub: lane.sub, anchor: 'middle' });
    f.lifeline(lane.x, 46, 456);
  }
  const rowY = index => 84 + index * 44;
  rows.forEach(([from, to, style, label, note], index) => {
    const y = rowY(index);
    f.beat(index + 1);
    f.step(24, y, index + 1);
    const x1 = lanes[from].x;
    const x2 = lanes[to].x;
    f.arrow([x1, y], [x2 + (x2 > x1 ? -1 : 1), y], { style, label, note, labelX: (x1 + x2) / 2 });
    if (index === 3) {
      f.rule(112, rowY(3) + 22, 112, rowY(6) - 16, { hue: 'indigo', dash: 'dotted', width: 1.6 });
      f.text(124, rowY(4) + 26, 'el stream queda abierto,', { size: 11, hue: 'indigo' });
      f.text(124, rowY(4) + 41, 'sin frames mientras espera', { size: 11, hue: 'indigo' });
    }
  });
});
