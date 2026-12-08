'use strict';

const { figure } = require('../../../_shared/figkit.js');

const agents = [
  { title: 'test-runner :41241', skills: ['run-tests'], tool: ['Git, CI runner', 'checkout y suite de tests'] },
  { title: 'code-reviewer :41242', skills: ['review-diff', 'answer-question'], tool: ['Git', 'trae la rama base'] },
  { title: 'deployer :41243', skills: ['deploy'], tool: ['API de despliegue', 'despliega a staging'] },
];

const colW = 186;
const xs = [20, 227, 434];

module.exports = figure('fig-a2a-and-tools', {
  height: 414,
  title: 'A2A entre agentes, herramientas dentro de cada uno',
  desc: 'El planner, el agente cliente, envía SendMessage por A2A a tres agentes remotos: test-runner en el puerto 41241 con la skill run-tests, code-reviewer en el puerto 41242 con las skills review-diff y answer-question, y deployer en el puerto 41243 con la skill deploy. El planner solo ve estas tarjetas y endpoints. Debajo de la línea discontinua, oculto al planner, cada agente ejecuta su propia lógica y llama a sus propios sistemas como herramientas: Git y un runner de CI para test-runner, Git para code-reviewer, y una API de despliegue para deployer.',
}, f => {
  f.kicker(20, 18, 'Agente cliente');
  const planner = f.box({ x: 170, y: 26, w: 300, h: 44, hue: 'violet', title: 'planner', sub: 'entrega payments-api: tests, review, deploy' });

  f.kicker(20, 96, 'A2A · lo que el planner ve');
  f.rule(20, 102, 620, 102, { dash: 'dashed' });
  f.kicker(20, 230, 'Oculto al planner');
  f.rule(20, 236, 620, 236, { dash: 'dashed' });
  f.text(320, 404, 'El kit simula estos sistemas en Python. Un agente real los llama a través de MCP o cualquier API.', { size: 11, serif: true, hue: 'ink-soft', anchor: 'middle' });

  f.beat(1);
  agents.forEach((agent, index) => {
    const x = xs[index];
    const mid = x + colW / 2;
    f.path(`M${planner.cx} ${planner.y + planner.h} V112 H${mid} V139`, { style: 'call' });
    f.text(mid + 6, 132, 'SendMessage', { size: 11.5 });
    f.box({ x, y: 140, w: colW, h: 62, hue: 'blue', title: agent.title, sub: agent.skills, titleSize: 12 });
  });

  f.beat(2);
  const logic = agents.map((agent, index) => f.box({ x: xs[index], y: 248, w: colW, h: 44, hue: 'plum', title: 'su propia lógica', sub: 'modelo y código', titleSize: 12 }));

  f.beat(3);
  agents.forEach((agent, index) => {
    const x = xs[index];
    const mid = x + colW / 2;
    f.arrow([mid, logic[index].y + logic[index].h], [mid, 335], { style: 'call', label: 'invocación', knock: true });
    f.box({ x, y: 336, w: colW, h: 46, hue: 'olive', title: agent.tool[0], sub: agent.tool[1], titleSize: 12 });
  });
});
