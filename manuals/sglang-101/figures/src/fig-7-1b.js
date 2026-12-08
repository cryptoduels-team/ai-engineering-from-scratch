'use strict';

const { figure } = require('../../../_shared/figkit.js');

const steps = [
  ['mide con sglang.benchmark.serving', 'TTFT, TPOT y salida tok/s en tres niveles de concurrencia · 5.1', 'olive'],
  ['--mem-fraction-static', 'dimensiona el KV pool para la máquina que compartes · 3.2', 'green'],
  ['orden del prompt', 'texto compartido primero, texto por petición al final, lee cached_tokens · 3.4', 'green'],
  ['--max-running-requests', 'topéa la concurrencia en la rodilla que mediste · 5.1', 'amber'],
  ['--cuda-graph-backend-decode, --attention-backend', 'un cambio por run, tras los pasos 1 a 4 · 4.1, 4.2', 'violet'],
  ['--tp-size, --dp-size, --attn-dp-size', 'solo si una réplica está saturada · 6.1', 'indigo'],
  ['--disaggregation-mode', 'solo si prefill retrasa decode de forma medible · 6.3', 'indigo'],
];

module.exports = figure('fig-7-1b', {
  height: 452,
  title: 'El orden para cambiar ajustes de SGLang',
  desc: 'Siete ajustes en el orden en que este manual los cambia: medir con sglang.benchmark.serving, dimensionar el KV pool, ordenar el prompt, topear la concurrencia en la rodilla, luego CUDA graphs y backends de attention, luego paralelismo, y disagregación al final. Cada fila nombra la sección que lo mide.',
}, f => {
  steps.forEach(([title, sub, hue], index) => {
    const y = 14 + index * 62;
    f.step(30, y + 24, index + 1, { hue });
    f.box({ x: 52, y, w: 568, h: 48, hue, title, sub: [sub], align: 'left' });
    if (index < steps.length - 1) f.line(30, y + 34, 30, y + 75, { style: 'state', head: false });
  });
});
