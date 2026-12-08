'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-4-3', {
  height: 456,
  title: 'El backend de attention por defecto en v0.5.22',
  desc: 'Un árbol de decisión. El tipo de attention del modelo se divide en MHA a la izquierda y MLA a la derecha. Para MHA: Hopper con CUDA 12.3 da fa3 por el issue 17411, Blackwell SM100 da trtllm_mha o fa4 para anchos K y V desiguales, AMD da aiter, Apple MPS da torch_native, y cualquier otra GPU da flashinfer, o triton cuando el modelo tiene attention sinks. Para MLA: Hopper da fa3, Blackwell da flashinfer, que DeepSeek V3 sobreescribe a trtllm_mla, AMD da aiter con 16 o 128 KV heads, y las demás dan triton.',
}, f => {
  const root = f.box({ x: 180, y: 20, w: 280, h: 46, hue: 'blue', title: 'get_default_attn_backend', sub: 'sin --attention-backend dado' });
  const mha = f.box({ x: 20, y: 100, w: 280, h: 46, hue: 'violet', title: 'modelo MHA', sub: 'Llama, Qwen, Gemma' });
  const mla = f.box({ x: 340, y: 100, w: 280, h: 46, hue: 'violet', title: 'modelo MLA', sub: 'DeepSeek V3, GLM MoE' });
  f.arrow(root.bottom(60), mha.top(220), { style: 'call' });
  f.arrow(root.bottom(220), mla.top(60), { style: 'call' });
  const left = [
    ['Hopper', 'fa3', 'issue 17411'],
    ['Blackwell SM100', 'trtllm_mha', 'fa4 si K, V difieren'],
    ['AMD ROCm', 'aiter', 'todos los modelos MHA'],
    ['Apple MPS', 'torch_native', 'PyTorch SDPA'],
    ['otras GPUs', 'flashinfer', 'triton con sinks'],
  ];
  const right = [
    ['Hopper', 'fa3', 'igual que MHA'],
    ['Blackwell SM100', 'flashinfer', 'override DeepSeek V3'],
    ['AMD ROCm', 'aiter', 'si 16 o 128 KV heads'],
    ['Apple MPS', 'torch_native', 'PyTorch SDPA'],
    ['otras GPUs', 'triton', 'kernels portables'],
  ];
  [[left, 20], [right, 340]].forEach(([rows, x]) => {
    f.rule(x + 8, 146, x + 8, 170 + (rows.length - 1) * 56 + 24, { hue: 'ink-mute' });
    rows.forEach(([gpu, backend, note], index) => {
      const y = 170 + index * 56;
      f.rule(x + 8, y + 24, x + 16, y + 24, { hue: 'ink-mute' });
      f.text(x + 20, y + 28, gpu, { size: 11, hue: 'ink-soft' });
      f.box({ x: x + 128, y, w: 152, h: 48, hue: 'violet', title: backend, titleSize: 12, sub: note });
    });
  });
});