'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, load } = require('../../../_shared/chart.js');

const runs = load(path.join(__dirname, '../../capture/gpu/summary/miles-gb10-lab.json')).runs;
const gain = key => { const r = runs[key].per_step.slice(0, 24); const m = rows => rows.reduce((a, x) => a + x.reward, 0) / rows.length; return m(r.slice(16, 24)) - m(r.slice(0, 8)); };
const items = [
  { name: '4, una seed', key: 'e2-n4', hue: 'olive' },
  { name: '8, seed 1234', key: 'plain-48', hue: 'green' },
  { name: '8, seed 2', key: 'plain-48-s2', hue: 'green' },
  { name: '8, seed 3', key: 'plain-48-s3', hue: 'green' },
  { name: '16, una seed', key: 'e2-n16', hue: 'teal' },
].map(i => ({ ...i, value: gain(i.key), label: `+${gain(i.key).toFixed(3)}` }));

module.exports = figure('fig-3-1', {
  height: 330,
  title: 'Más respuestas por prompt, mismo aprendizaje en 24 pasos',
  desc: `Ganancia de recompensa sobre los primeros 24 pasos, la media de los pasos 16 a 23 menos la media de los pasos 0 a 7, para 4, 8 y 16 respuestas por prompt. 4 respuestas: +${gain('e2-n4').toFixed(3)}. 8 respuestas, tres seeds: +${gain('plain-48').toFixed(3)}, +${gain('plain-48-s2').toFixed(3)}, +${gain('plain-48-s3').toFixed(3)}. 16 respuestas: +${gain('e2-n16').toFixed(3)}.`,
}, f => {
  const c = chart(f, { x: 60, y: 40, w: 560, h: 210, xDomain: [0, 1], yDomain: [0, 0.12], yTicks: [0, 0.12], yFormat: v => v.toFixed(2), yLabel: 'ganancia de recompensa en 24 pasos' });
  c.bars(items, { width: 60 });
  f.text(340, 284, 'respuestas por prompt', { size: 11.5, anchor: 'middle', serif: true, hue: 'ink-soft' });
  f.text(60, 316, '16 respuestas se mantuvo dentro del rango de las tres seeds de 8.', { size: 12, serif: true });
});