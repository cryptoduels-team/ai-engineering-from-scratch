'use strict';

const { figure } = require('../../../_shared/figkit.js');
const { chart, legend } = require('../../../_shared/chart.js');

const NODE = 121.69;
const LIMIT = 0.95 * NODE;
const items = [
  { name: '0.6B', value: 0.6 * 16, hue: 'blue', label: 'unos 10 GB' },
  { name: '1.7B', value: 1.7 * 16, hue: 'blue', label: 'unos 27 GB' },
  { name: '4B', value: 4 * 16, hue: 'blue', label: 'unos 64 GB' },
  { name: '4B, run 1', value: 115.86, hue: 'rose', label: ' ' },
  { name: '4B, run 2', value: 119.18, hue: 'rose', label: ' ' },
];

module.exports = figure('fig-2-1', {
  height: 340,
  title: '1.7B cabe para pasos cortos, y 4B no',
  desc: 'Barras azules: el estado del entrenador del fine-tuning completo con Adam, estimado en 16 bytes por parámetro, antes de activaciones y el motor. Barras rosas: la memoria del nodo que Ray leyó cuando detuvo los dos runs de 4B, 115.86 GB con la fracción de memoria del motor en 0.4 y 119.18 GB en 0.2, de 121.69 GB. Ray detiene un worker por encima del 95 por ciento del nodo, unos 115.6 GB.',
}, f => {
  const c = chart(f, { x: 60, y: 56, w: 560, h: 210, xDomain: [0, 1], yDomain: [0, 130], yTicks: [0, 30, 60, 90, 120], yLabel: 'GB' });
  f.rule(60, c.py(NODE), 620, c.py(NODE), { hue: 'ink' });
  f.text(64, c.py(NODE) - 5, 'nodo, 121.7 GB', { size: 11, hue: 'ink-soft' });
  f.line(60, c.py(LIMIT), 620, c.py(LIMIT), { style: 'fail', head: false, packet: false });
  f.text(64, c.py(LIMIT) + 14, 'Ray detiene un worker sobre el 95 %', { size: 11, hue: 'rose', knock: true });
  c.bars(items, { width: 60 });
  c.note(0.7, 70, '115.9 GB', { anchor: 'middle', hue: 'rose', serif: false });
  c.note(0.9, 70, '119.2 GB', { anchor: 'middle', hue: 'rose', serif: false });
  legend(f, [{ name: 'estado del entrenador, estimado', hue: 'blue' }, { name: 'memoria del nodo en el kill de Ray', hue: 'rose' }], 60, 22);
  f.text(60, 324, 'Bajar la memoria del motor no salvó a 4B. Todos los runs usaron respuestas de 256 tokens.', { size: 12, serif: true });
});