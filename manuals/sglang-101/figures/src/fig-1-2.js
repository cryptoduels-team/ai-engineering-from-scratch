'use strict';

const { figure } = require('../../../_shared/figkit.js');

const layers = [
  { hue: 'olive', title: 'client', sub: 'curl, el SDK de OpenAI, sglang.benchmark.serving', owner: 'tuyo' },
  { hue: 'grey', title: 'sgl-model-gateway', sub: 'ruta peticiones entre servidores, sección 6.4', owner: 'separado', dash: 'dashed' },
  { hue: 'blue', title: 'TokenizerManager', sub: 'HTTP y API de OpenAI, texto a ids de token', owner: 'SGLang' },
  { hue: 'blue', title: 'Scheduler', sub: 'lotes, admisión, retracción, overlap', owner: 'SGLang' },
  { hue: 'green', title: 'KV pool y UnifiedRadixCache', titleSize: 12, sub: '181,574 slots, prefijos cacheados', owner: 'SGLang' },
  { hue: 'violet', title: 'forward pass', sub: 'backend de attention, CUDA graphs, MLX en un Mac', owner: 'SGLang' },
  { hue: 'blue', title: 'DetokenizerManager', sub: 'ids de token a texto, stop strings, streaming', owner: 'SGLang' },
  { hue: 'teal', title: 'pesos del modelo', sub: 'mlx-community/Qwen3-0.6B-4bit, calidad de respuesta', owner: 'el modelo' },
  { hue: 'grey', title: 'presupuesto de memoria y hardware', titleSize: 12, sub: '--mem-fraction-static, otros programas', owner: 'operador', dash: 'dashed' },
];

module.exports = figure('fig-1-2', {
  height: 470,
  title: 'Lo que posee SGLang',
  desc: 'Una pila de nueve capas, del cliente arriba al hardware abajo. SGLang posee el manager del tokenizador, el scheduler, el KV pool con su radix cache, el forward pass y el detokenizador. El model gateway es un componente separado. Los pesos del modelo deciden la calidad de la respuesta, y el operador decide el presupuesto de memoria.',
}, f => {
  f.kicker(20, 18, 'capa');
  f.kicker(540, 18, 'dueño');
  layers.forEach((layer, index) => {
    const y = 30 + index * 48;
    f.box({ x: 20, y, w: 500, h: 40, hue: layer.hue, dash: layer.dash, title: layer.title, sub: layer.sub, align: 'left' });
    f.text(540, y + 25, layer.owner, { size: 12, weight: layer.owner === 'SGLang' ? 700 : undefined, hue: layer.owner === 'SGLang' ? 'blue' : 'ink-soft' });
  });
});