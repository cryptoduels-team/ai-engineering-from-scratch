'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, load } = require('../../../_shared/chart.js');

const graph = load(path.join(__dirname, '../../capture/lab/summary/recursion-mac.json'));
const agent = load(path.join(__dirname, '../../capture/lab/summary/recursion-x86.json'));
const same = values => {
  if (!values.every(v => v === values[0])) throw new Error('fig-6-8b: runs differ');
  return values[0];
};
const capped = agent.cases.create_agent_forever_no_config_capped;
const points = [
  { steps: graph.cases.stategraph_loop_recursion_limit_25.limit_reached, label: 'config 25', hue: 'indigo' },
  { steps: graph.cases.stategraph_loop_env_25.limit_reached, label: 'env var 25', hue: 'indigo' },
  { steps: graph.cases.stategraph_loop_no_config.limit_reached, label: 'default', hue: 'indigo' },
  { steps: agent.cases.create_agent_forever_recursion_limit_25.limit_reached, label: 'config 25', hue: 'blue', calls: same(agent.cases.create_agent_forever_recursion_limit_25.model_calls) },
  { steps: agent.cases.create_agent_forever_recursion_limit_101.limit_reached, label: 'config 101', hue: 'blue', calls: same(agent.cases.create_agent_forever_recursion_limit_101.model_calls) },
  { steps: capped.steps, label: 'default', hue: 'rose', calls: capped.model_calls },
];

module.exports = figure('fig-6-8b', {
  height: 356,
  title: 'Steps antes de GraphRecursionError',
  desc: `Un gráfico de puntos en escala log de los steps que hizo cada run antes de detenerse. Un loop de StateGraph en el Mac, sin modelo, se detuvo en 25 steps con recursion_limit 25 y con la variable de entorno en 25, y en ${graph.cases.stategraph_loop_no_config.limit_reached} sin config. Un agent create_agent con Qwen3 4B en el guest servidor x86 se detuvo en 25 steps después de ${points[3].calls} model calls y en 101 después de ${points[4].calls}, en 3 de 3 runs cada uno. Con el límite default, el script de lab lo detuvo en ${capped.steps} steps después de ${capped.model_calls} model calls en ${Math.round(capped.wall_s / 60)} minutos.`,
}, f => {
  const c = chart(f, { x: 70, y: 40, w: 540, h: 200, xDomain: [0, 7.5], yDomain: [10, 30000], yScale: 'log10', yTicks: [10, 100, 1000, 10000], yLabel: 'steps antes de la parada, escala log' });
  points.forEach((p, i) => {
    const slot = i < 3 ? i + 1 : i + 1.5;
    const x = c.px(slot);
    f.dot(x, c.py(p.steps), { hue: p.hue, r: 3.5 });
    f.text(x, c.py(p.steps) - 10, String(p.steps), { size: 11, anchor: 'middle', hue: p.hue, knock: true });
    f.text(x, 258, p.label, { size: 11, anchor: 'middle', hue: 'ink-soft' });
    if (p.calls) f.text(x, 274, `${p.calls} calls`, { size: 11, anchor: 'middle', serif: true, hue: 'ink-soft' });
  });
  f.text((c.px(1) + c.px(3)) / 2, 296, 'loop de StateGraph, el Mac', { size: 11.5, anchor: 'middle', weight: 700, hue: 'indigo' });
  f.text((c.px(4.5) + c.px(6.5)) / 2, 296, 'create_agent, Qwen3 4B', { size: 11.5, anchor: 'middle', weight: 700, hue: 'blue' });
  f.text(70, 326, 'Las calls bajo un caso de agent son sus model calls. El agent corrió en el guest servidor x86.', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(70, 344, `La run default rosa no alcanzó el límite: el script de lab la detuvo después de ${Math.round(capped.wall_s)} s.`, { size: 11, serif: true, hue: 'rose' });
});
