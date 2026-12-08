'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-4-9', {
  height: 340,
  title: 'Una fila reducida en dos batches',
  desc: 'Dos columnas. A la izquierda, un kernel por defecto de multiplicación de matrices reduce la misma fila de petición en dos tiles cuando el batch tiene 1 petición y en cuatro tiles cuando el batch tiene 37 peticiones, así que las sumas parciales se suman en órdenes distintos y los últimos bits del resultado pueden diferir. A la derecha, un kernel batch-invariant usa la misma división fija en ambos batches, así que el resultado son los mismos bits en ambos.',
}, f => {
  f.kicker(20, 18, 'A · kernel por defecto');
  f.kicker(336, 18, 'B · batch-invariant kernel');
  f.rule(320, 8, 320, 332, { dash: 'dashed' });
  const column = (x, rows) => {
    rows.forEach((row, index) => {
      const y = 34 + index * 140;
      f.text(x, y + 10, row.label, { size: 11, hue: 'ink-soft' });
      const tileW = (284 - (row.tiles - 1) * 6) / row.tiles;
      for (let t = 0; t < row.tiles; t += 1) f.rect(x + t * (tileW + 6), y + 20, tileW, 26, { hue: 'violet' });
      f.text(x, y + 66, `${row.tiles} sumas parciales, sumadas en orden`, { size: 11, serif: true, hue: 'ink-soft' });
      f.box({ x, y: y + 76, w: 284, h: 36, hue: row.hue, title: row.result, titleSize: 12, dash: row.dash });
    });
  };
  column(20, [
    { label: 'batch de 1', tiles: 2, result: 'logit x', hue: 'plum' },
    { label: 'batch de 37', tiles: 4, result: 'logit x, últimos bits pueden diferir', titleSize: 11, hue: 'rose', dash: 'dashed' },
  ]);
  column(336, [
    { label: 'batch de 1', tiles: 4, result: 'logit x', hue: 'plum' },
    { label: 'batch de 37', tiles: 4, result: 'logit x, mismos bits', hue: 'plum' },
  ]);
});
