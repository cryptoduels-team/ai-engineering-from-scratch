'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, legend, load } = require('../../../_shared/chart.js');

const runs = load(path.join(__dirname, '../../capture/gpu/summary/l4-gpu1.json')).load;
const tpot = (key, x) => runs[key].points.find(p => p.x === x).median_tpot_ms.median;

module.exports = figure('fig-4-2', {
  height: 320,
  title: 'La especulación n-gram bajó el tiempo por token a cerca de un tercio con un usuario',
  desc: 'Tiempo mediano por token de salida en una NVIDIA L4 con Qwen3-8B, un pool de KV pequeño, dos seeds, prompts aleatorios. Con un usuario, 241.7 ms sin especulación y 76.6 ms con n-gram. Con cuatro usuarios, 272.6 ms y 101.3 ms. La GPU corrió a 375 a 443 MHz en las cuatro ejecuciones.',
}, f => {
  const c = chart(f, { x: 66, y: 50, w: 540, h: 200, yDomain: [0, 300], xDomain: [0, 1], yTicks: [0, 100, 200, 300], yLabel: 'ms medianos por token' });
  c.bars([
    { name: '1 usuario, ninguna', value: tpot('vllm-fast-b', 1), hue: 'grey', label: '241.7' },
    { name: '1 usuario, n-gram', value: tpot('vllm-ngram', 1), hue: 'green', label: '76.6' },
    { name: '4 usuarios, ninguna', value: tpot('vllm-fast-b', 4), hue: 'grey', label: '272.6' },
    { name: '4 usuarios, n-gram', value: tpot('vllm-ngram', 4), hue: 'green', label: '101.3' },
  ], { width: 70 });
  f.text(66, 306, 'Más bajo es más rápido. Prompts aleatorios, contadores de aceptación no registrados.', { size: 11.5, serif: true, hue: 'ink-soft' });
});