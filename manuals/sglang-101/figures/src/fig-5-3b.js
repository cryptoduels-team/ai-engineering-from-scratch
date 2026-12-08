'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-5-3b', {
  height: 306,
  title: 'Seis hallazgos y el mecanismo detrás de cada uno',
  desc: 'Seis filas de los reportes de campo independientes. Cada fila nombra un workload, el resultado que se reportó y el mecanismo de SGLang que lo explica: kernels, la radix cache, chunked prefill, el límite del decode graph, attention data y expert parallelism, y el costo de los draft tokens.',
}, f => {
  f.kicker(20, 18, 'workload');
  f.kicker(222, 18, 'resultado reportado');
  f.kicker(440, 18, 'mecanismo');
  const rows = [
    ['prompts únicos, dense', 'empate dentro de unos pocos %', 'mismos kernels', 'violet', false],
    ['prefijos repetidos', 'primer token 583 vs 2,141 ms', 'radix cache', 'green', false],
    ['prompts de 16k tokens', 'primer token más lento, TPOT más rápido', 'chunked prefill 8,192', 'blue', false],
    ['sin tope de concurrencia', 'ITL 100.92 vs 28.84 ms', 'límite del graph (?)', 'violet', true],
    ['DeepSeek MoE, multi-GPU', 'engine de referencia, MLPerf auditado', 'attention DP y EP', 'blue', false],
    ['MTP en un B200', 'TPOT de 18.43 a 9.92 ms', 'costo del draft', 'plum', false],
  ];
  rows.forEach(([workload, result, mechanism, hue, guess], index) => {
    const y = 30 + index * 44;
    f.box({ x: 20, y, w: 190, h: 34, hue: 'olive', title: workload, titleSize: 11.5 });
    f.text(222, y + 22, result, { size: 11, serif: true, hue: 'ink-soft' });
    f.box({ x: 440, y, w: 180, h: 34, hue, title: mechanism, titleSize: 11.5, dash: guess ? 'dashed' : undefined });
  });
  f.text(20, 300, 'Un borde punteado marca nuestra hipótesis, no un hallazgo del reporte.', { size: 11, serif: true, hue: 'ink-soft' });
});
