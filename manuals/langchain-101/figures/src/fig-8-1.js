'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, load } = require('../../../_shared/chart.js');

const data = load(path.join(__dirname, '../../capture/lab/summary/agent-server-x86-real.json'));
const servers = [
  ['dev-default', 'default, 1 job', 'rose'],
  ['dev-njobs10', '10 jobs por worker', 'indigo'],
];
const levels = [1, 4, 16];
const point = (server, c) => data.load.find(row => row.server === server && row.clients === c);
const runs = data.load.reduce((sum, row) => sum + row.ok, 0);
const errors = data.load.reduce((sum, row) => sum + row.errors, 0);

module.exports = figure('fig-8-1', {
  height: 360,
  title: 'Ejecuciones por segundo bajo langgraph dev con Qwen3 4B, por clientes concurrentes',
  desc: `Un gráfico de puntos de ejecuciones por segundo contra clientes concurrentes, 1, 4 y 16, en escala log, para langgraph dev en el guest servidor x86 con un agente Qwen3 4B en CPU, una ejecución de carga por punto. Por defecto, un job por worker: ${levels.map(c => point('dev-default', c).runs_per_s).join(', ')} ejecuciones por segundo. Diez jobs por worker: ${levels.map(c => point('dev-njobs10', c).runs_per_s).join(', ')}. Las ${runs} ejecuciones respondieron bien, con ${errors} errores.`,
}, f => {
  const c = chart(f, { x: 70, y: 40, w: 380, h: 240, xScale: 'log2', xDomain: [0.8, 20], yDomain: [0, 0.3], xTicks: levels, yTicks: [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3], yLabel: 'runs por segundo', xLabel: 'clientes concurrentes' });
  const ends = [];
  servers.forEach(([key, name, hue]) => {
    const pts = levels.map(n => [n, point(key, n).runs_per_s]);
    c.series(pts, { hue, r: 3.2 });
    ends.push({ name, hue, y: c.py(pts[pts.length - 1][1]) });
  });
  ends.sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i += 1) if (ends[i].y - ends[i - 1].y < 15) ends[i].y = ends[i - 1].y + 15;
  ends.forEach(end => f.text(c.px(20) + 10, end.y + 4, end.name, { size: 11, hue: end.hue }));
  f.text(70, 334, 'Cada punto es una ejecución de carga del grafo de agente: 10 con 1 y 4 clientes, 32 con 16.', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(70, 350, 'Ollama sirvió una llamada al modelo a la vez, 0.44 a 0.45 por segundo desde 4 clientes.', { size: 11, serif: true, hue: 'ink-soft' });
});
