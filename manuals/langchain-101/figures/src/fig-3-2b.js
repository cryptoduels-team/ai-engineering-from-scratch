'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, load } = require('../../../_shared/chart.js');

const data = load(path.join(__dirname, '../../capture/lab/summary/retries-x86.json'));
const faults = [['m_drop_always', 'conexión caída siempre'], ['m_refused_always', 'puerto rechazado siempre'], ['m_timeout_always', 'timeout en cada llamada']];
const configs = [['openai_client_default', 'default del cliente', 'plum'], ['openai_mw_only', 'solo middleware', 'blue'], ['openai_stacked', 'ambas capas', 'rose']];
const cell = (fault, config) => data.cells[`${fault} ${config}`].model_attempts;

module.exports = figure('fig-3-2b', {
  height: 360,
  title: 'Intentos de modelo en el relay para una llamada al modelo que falla',
  desc: `Un gráfico de puntos de intentos de modelo en un relay delante de Ollama con Qwen3 4B en el guest servidor x86, 3 ejecuciones para cada celda. Tres grupos para una conexión caída, un puerto rechazado y un timeout en cada llamada. En cada grupo el comportamiento por defecto del cliente de ChatOpenAI hizo ${cell('m_drop_always', 'openai_client_default')[0]} intentos, ModelRetryMiddleware con los reintentos del cliente apagados hizo ${cell('m_drop_always', 'openai_mw_only')[0]}, y ambas capas juntas hicieron ${cell('m_drop_always', 'openai_stacked')[0]}. Las tres ejecuciones de cada celda dieron el mismo conteo.`,
}, f => {
  const c = chart(f, { x: 70, y: 40, w: 540, h: 230, xDomain: [0, 12], yDomain: [0, 10], yTicks: [0, 1, 3, 7, 9], yLabel: 'intentos de modelo en el relay' });
  f.rule(c.px(0), c.py(7), c.px(12), c.py(7), { hue: 'ink-mute', dash: 'dashed' });
  f.text(c.px(12) - 4, c.py(7) - 6, 'los 6 retries documentados, 7 intentos', { size: 11, serif: true, anchor: 'end', hue: 'ink-mute', knock: true });
  faults.forEach(([fault, label], g) => {
    configs.forEach(([config, , hue], i) => {
      const slot = 1 + g * 4 + i;
      cell(fault, config).forEach((v, j) => f.dot(c.px(slot) + (j - 1) * 7, c.py(v), { hue, r: 3 }));
    });
    f.text(c.px(2 + g * 4), 290, label, { size: 11, anchor: 'middle', hue: 'ink-soft' });
  });
  configs.forEach(([, label, hue], i) => {
    const x = 70 + i * 180;
    f.dot(x + 4, 322, { hue, r: 3.5 });
    f.text(x + 14, 326, label, { size: 11.5, hue });
  });
  f.text(70, 350, 'Cada punto es una ejecución en el guest servidor x86. El 404 real hizo 1 intento en cada uno.', { size: 11, serif: true, hue: 'ink-soft' });
});
