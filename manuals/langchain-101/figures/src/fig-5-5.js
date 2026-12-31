'use strict';

const path = require('path');
const { figure, color } = require('../../../_shared/figkit.js');
const { chart, load } = require('../../../_shared/chart.js');

const data = load(path.join(__dirname, '../../capture/lab/summary/long-threads-x86-real.json'));
const variants = [
  { key: 'none', hue: 'plum', name: 'sin summarization' },
  { key: 'tok6000_keep1500', hue: 'blue', name: '6,000 tokens, guarda 1,500' },
  { key: 'msgs60_keep7', hue: 'teal', name: '60 mensajes, conserva 7' },
  { key: 'msgs20_keep1', hue: 'green', name: '20 mensajes, conserva 1' },
];
const v = key => data.variants[key];
const s = ms => ms / 1000;
const mid = block => { const [a, b] = block.turns.split('-').map(Number); return (a + b) / 2; };
const medians = key => v(key).blocks.map(block => s(block.turn_p50_ms));
const triggered = variants.filter(variant => variant.key !== 'none');
const low = Math.min(...triggered.flatMap(variant => medians(variant.key)));
const high = Math.max(...triggered.flatMap(variant => medians(variant.key)));
const full = v('none').full_context_turns;
const slow = full.map(turn => turn.turn_s);

module.exports = figure('fig-5-5', {
  height: 380,
  title: 'Tiempo por turno en 200 turnos en Qwen3 4B, con y sin resumen',
  desc: `Un gráfico de puntos del tiempo mediano por turno de cada bloque de 25 turnos, en escala log de 1 a 1,000 segundos, para una ejecución por variante en el guest servidor x86. Sin resumen la mediana crece de ${s(v('none').blocks[0].turn_p50_ms).toFixed(1)} s a ${s(v('none').blocks[v('none').blocks.length - 1].turn_p50_ms).toFixed(1)} s, y la ejecución se detiene después del turno ${v('none').turns}. Los anillos abiertos marcan sus turnos ${full[0].turn} a ${full[full.length - 1].turn}, después de que el prompt llegó a ${v('none').prompt_tokens_max.toLocaleString('en-US')} tokens, que tomó ${Math.min(...slow).toFixed(0)} a ${Math.max(...slow).toFixed(0)} s cada uno. Con un disparador, cada mediana de bloque se mantiene entre ${low.toFixed(1)} y ${high.toFixed(1)} s en 200 turnos. Una banda sombreada detrás de cada línea abarca del percentil 10 al 90 de los turnos en cada bloque, y su parte superior trae los turnos con una llamada de resumen.`,
}, f => {
  const c = chart(f, { x: 70, y: 40, w: 380, h: 250, yScale: 'log10', xDomain: [0, 200], yDomain: [1, 1000], xTicks: [0, 25, 50, 75, 100, 125, 150, 175, 200], yTicks: [1, 3, 10, 30, 100, 300, 1000], yLabel: 'turn mediano, segundos', xLabel: 'número de turn', yFormat: t => String(t) });
  variants.forEach(variant => c.band(v(variant.key).blocks.map(block => [mid(block), s(block.turn_p10_ms)]), v(variant.key).blocks.map(block => [mid(block), s(block.turn_p90_ms)]), { hue: variant.hue, opacity: 0.12 }));
  const ends = [];
  variants.forEach(variant => {
    const points = v(variant.key).blocks.map(block => [mid(block), s(block.turn_p50_ms)]);
    c.series(points, { hue: variant.hue, r: 2.8 });
    if (variant.key !== 'none') ends.push({ ...variant, y: c.py(points[points.length - 1][1]) });
  });
  full.forEach(turn => f.emit(`<circle cx="${c.px(turn.turn).toFixed(1)}" cy="${c.py(turn.turn_s).toFixed(1)}" r="3.2" fill="${color('paper')}" stroke="${color('plum-ink')}" stroke-width="1.4"/>`));
  f.text(c.px(full[full.length - 1].turn) + 10, c.py(Math.max(...slow)) + 4, `sin resumen, turnos ${full[0].turn} a ${full[full.length - 1].turn}`, { size: 11, hue: 'plum', knock: true });
  f.text(c.px(full[full.length - 1].turn) + 10, c.py(Math.max(...slow)) + 18, `contexto lleno, ejecución detenida`, { size: 11, hue: 'plum', knock: true });
  ends.sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i += 1) if (ends[i].y - ends[i - 1].y < 14) ends[i].y = ends[i - 1].y + 14;
  ends.forEach(end => f.text(c.px(200) + 10, end.y + 4, end.name, { size: 11, hue: end.hue }));
  f.text(20, 340, 'Una ejecución por variante en PostgresSaver con Qwen3 4B en CPU. Cada punto es la mediana de 25 turnos,', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 356, 'y cada anillo abierto es un turno. La banda abarca del percentil 10 al 90 de cada bloque.', { size: 11, serif: true, hue: 'ink-soft' });
});
