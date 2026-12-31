'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const data = load(path.join(__dirname, '../../capture/lab/summary/structured-output-mac.json'));
const models = [['qwen3:0.6b', '0.6B, n=20'], ['qwen3:1.7b', '1.7B, n=10'], ['qwen3:4b-instruct-2507-q4_K_M', '4B, n=10'], ['qwen3:8b', '8B, n=10']];
const schemas = ['flat', 'nested', 'union', 'enum'];
const strategies = [['tool', 'ToolStrategy'], ['provider', 'ProviderStrategy']];
const hueOf = { valid: 'blue', retried_valid: 'amber', raised: 'rose', missing: 'rose' };
const count = (key, outcome) => data.cells[key].outcomes.filter(o => o === outcome).length;

module.exports = figure('fig-4-2b', {
  height: 400,
  title: 'El resultado de cada ejecución de salida estructurada',
  desc: `Una matriz de puntos de 400 ejecuciones en el Mac con cuatro modelos Qwen3 en Ollama. Las filas son los esquemas flat, nested, union y enum bajo ToolStrategy y ProviderStrategy, y las columnas son los modelos 0.6B, 1.7B, 4B y 8B. Los puntos azules son válidos en la primera llamada, los puntos ámbar son válidos después de un reintento, y los puntos rosas lanzaron. ProviderStrategy lanzó en cada ejecución de union en tiempo de build y en ${count('qwen3:4b-instruct-2507-q4_K_M enum provider', 'raised')} ejecuciones de enum en el modelo 4B, y fue válido en lo demás. ToolStrategy lanzó en ${count('qwen3:0.6b nested tool', 'raised')} de 20 ejecuciones nested en 0.6B y ${count('qwen3:8b nested tool', 'raised')} de 10 en 8B. El resumen guarda ${data.runs} ejecuciones, y el resto usa AutoStrategy.`,
}, f => {
  const x0 = 170;
  const colW = 112;
  models.forEach(([, label], c) => f.text(x0 + c * colW + 48, 26, label, { size: 11, anchor: 'middle', hue: 'ink-soft' }));
  let y = 42;
  strategies.forEach(([strategy, strategyLabel], s) => {
    f.kicker(20, y + 12, strategyLabel, { hue: 'ink-soft' });
    y += 20;
    schemas.forEach(schema => {
      f.text(30, y + 14, schema, { size: 11.5 });
      f.rule(x0 - 8, y + 30, 620, y + 30, { hue: 'ink-mute', opacity: 0.25 });
      models.forEach(([model], c) => {
        const outcomes = data.cells[`${model} ${schema} ${strategy}`].outcomes;
        outcomes.forEach((outcome, i) => {
          const dx = (i % 10) * 10;
          const dy = outcomes.length > 10 ? (i < 10 ? 5 : 17) : 11;
          f.dot(x0 + c * colW + dx, y + dy, { hue: hueOf[outcome], r: 3.4 });
        });
      });
      y += 32;
    });
    y += 4;
  });
  const legend = [['válido en la primera call', 'blue'], ['válido tras un retry', 'amber'], ['lanzaron', 'rose']];
  let lx = 20;
  legend.forEach(([label, hue]) => {
    f.dot(lx + 4, y + 16, { hue, r: 3.8 });
    const box = f.text(lx + 14, y + 20, label, { size: 11.5, hue });
    lx = box.right + 24;
  });
  f.text(20, y + 42, 'Cada punto es una ejecución en el Mac. Cada union con ProviderStrategy lanzó en create_agent.', { size: 11, serif: true, hue: 'ink-soft' });
});
