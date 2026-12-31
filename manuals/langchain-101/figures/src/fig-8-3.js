'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, load } = require('../../../_shared/chart.js');

const data = load(path.join(__dirname, '../../capture/lab/summary/overhead-mac-real.json'));
const v = data.variants;
const programs = [
  ['a_plain_openai', ['plain', 'loop de openai'], 'grey'],
  ['b_bind_tools_loop', ['ChatOpenAI', 'loop bind_tools'], 'blue'],
  ['c_create_agent', ['create_agent'], 'blue'],
  ['d_create_agent_saver', ['create_agent', 'InMemorySaver'], 'teal'],
  ['e_stategraph', ['StateGraph', 'hecho a mano'], 'blue'],
];

module.exports = figure('fig-8-3', {
  height: 380,
  title: 'Tiempo más allá del modelo en una ejecución de tres llamadas de Qwen3 4B',
  desc: `Un gráfico de puntos de los milisegundos fuera del modelo en cada ejecución en el Mac, ${v.a_plain_openai.n} ejecuciones por programa, contra Qwen3 4B en Ollama vía un proxy que temporizó cada llamada al modelo. Medianas: bucle plano de openai ${v.a_plain_openai.framework_ms_median} ms, bucle bind_tools de ChatOpenAI ${v.b_bind_tools_loop.framework_ms_median} ms, create_agent ${v.c_create_agent.framework_ms_median} ms, create_agent con InMemorySaver ${v.d_create_agent_saver.framework_ms_median} ms, StateGraph hecho a mano ${v.e_stategraph.framework_ms_median} ms.`,
}, f => {
  const c = chart(f, { x: 70, y: 40, w: 540, h: 250, xDomain: [0, 5], yDomain: [0, 80], yTicks: [0, 20, 40, 60, 80], yLabel: 'milisegundos fuera del modelo' });
  programs.forEach(([key, label, hue], i) => {
    const cx = c.px(i + 0.5);
    const d = v[key].framework_ms.map((ms, j) => `M${Math.round(cx + ((j * 37) % 61 - 30) * 1.3) - 2} ${Math.round(c.py(ms))}a2 2 0 1 0 4 0a2 2 0 1 0-4 0`).join('');
    f.mark(d, { hue });
    const med = v[key].framework_ms_median;
    f.rule(cx - 44, c.py(med), cx + 44, c.py(med), { hue: 'ink', width: 2 });
    f.text(cx, c.py(med) - 8, `${med} ms`, { size: 11, hue: 'ink', anchor: 'middle', knock: true, weight: 700 });
    label.forEach((line, k) => f.text(cx, 308 + k * 14, line, { size: 11, anchor: 'middle', hue: 'ink-soft' }));
  });
  f.text(70, 356, `Cada punto es una ejecución de tres llamadas al modelo y dos a herramienta, ${v.a_plain_openai.n} por programa.`, { size: 11, serif: true, hue: 'ink-soft' });
  f.text(70, 372, 'La línea negra es la mediana. Las rondas de warm-up quedan fuera.', { size: 11, serif: true, hue: 'ink-soft' });
});
