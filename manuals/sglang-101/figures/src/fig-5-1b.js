'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-5-1b', {
  height: 268,
  title: 'De dónde se calcula cada línea del reporte de benchmark',
  desc: 'Cinco líneas del reporte de benchmark, cada una con la fórmula que usa calculate_metrics y el valor del run con tope de 8: Concurrency 7.96, Peak concurrent requests 16, median TTFT 785.79 ms, median TPOT 22.52 ms, median ITL 20.35 ms.',
}, f => {
  f.kicker(20, 18, 'línea del reporte');
  f.kicker(232, 18, 'calculada como');
  f.kicker(515, 18, 'con tope 8');
  const rows = [
    ['Concurrency', 'suma de latencias E2E / duración', '7.96'],
    ['Peak concurrent requests', 'máximo de peticiones activas en un segundo', '16'],
    ['TTFT', 'de envío al primer chunk en stream', '785.79 ms'],
    ['TPOT', '(latency - TTFT) / (tokens - 1)', '22.52 ms'],
    ['ITL', 'cada hueco entre dos chunks, en pool', '20.35 ms'],
  ];
  rows.forEach(([line, formula, value], index) => {
    const y = 32 + index * 46;
    f.box({ x: 20, y, w: 200, h: 34, hue: 'olive', title: line, titleSize: 12 });
    f.text(232, y + 22, formula, { size: 11.5, serif: true, hue: 'ink-soft' });
    f.text(515, y + 22, value, { size: 11.5 });
  });
  f.text(20, 262, 'Valores medianos para TTFT, TPOT e ITL.', { size: 11, serif: true, hue: 'ink-soft' });
});
