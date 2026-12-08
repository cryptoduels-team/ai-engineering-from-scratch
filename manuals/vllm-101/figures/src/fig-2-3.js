'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-2-3', {
  height: 252,
  title: 'En un DGX Spark, vLLM toma una porción de un pool de memoria',
  desc: 'El GB10 reporta 121.7 GiB en total. Con una fracción de 0.75, vLLM toma 91.3 GiB: 56.93 GiB de pesos, 31.32 GiB de KV cache y unos 3 GiB para el perfil de arranque y los CUDA graphs. Los otros 30.4 GiB quedan para el sistema operativo, el page cache y otros programas.',
}, f => {
  const total = 121.7;
  const scale = 600 / total;
  const parts = [
    { gib: 56.93, hue: 'violet', label: 'pesos', value: '56.93 GiB' },
    { gib: 31.32, hue: 'green', label: 'KV cache', value: '31.32 GiB' },
    { gib: 3.05, hue: 'amber', label: 'perfil y graphs', value: 'unos 3 GiB' },
    { gib: 30.4, hue: 'grey', label: 'sistema operativo, page cache, otros programas', value: '30.4 GiB' },
  ];
  f.kicker(20, 18, 'un pool de 121.7 GiB, CPU y GPU juntos');
  let x = 20;
  const spans = parts.map(p => { const w = p.gib * scale; const span = { x, w }; x += w; return span; });
  parts.forEach((p, i) => f.rect(spans[i].x, 30, spans[i].w - (i < 3 ? 2 : 0), 46, { hue: p.hue, dash: p.hue === 'grey' ? 'dashed' : undefined }));
  f.rule(20, 92, 20 + 91.3 * scale, 92, { hue: 'blue', width: 2 });
  f.text(20, 108, 'vLLM, --gpu-memory-utilization 0.75, 91.3 GiB', { size: 11.5, weight: 700, hue: 'blue' });
  parts.forEach((p, i) => {
    const y = 140 + i * 26;
    f.rect(20, y - 10, 12, 12, { hue: p.hue });
    f.text(42, y, p.value, { size: 12, weight: 700 });
    f.text(170, y, p.label, { size: 11.5, serif: true, hue: 'ink-soft' });
  });
});