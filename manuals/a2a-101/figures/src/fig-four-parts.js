'use strict';

const { figure, color, measure } = require('../../../_shared/figkit.js');

const rows = [
  {
    member: 'raw',
    value: 'LS0tIGEvcGF5bWVudHMvcmVmdW5kcy5weQor',
    note: 'primeros 36 de 236 caracteres base64',
    media: 'filename "refunds.diff"   mediaType "text/x-diff"',
    from: 'enviado por el planner, un diff de cinco líneas · 06-input-required.http',
    hue: 'violet',
  },
  {
    member: 'text',
    value: '"Which base branch should I compare this diff against?"',
    media: 'mediaType ausente: el kit lo lee como text/plain',
    from: 'enviado por code-reviewer en status.message · 06-input-required.http',
    hue: 'blue',
  },
  {
    member: 'data',
    value: '"base": "main"',
    note: 'más "findings", dos objetos con file, line, severity, finding',
    media: 'mediaType "application/json"',
    from: 'parte 2 del artifact review.json, enviado por code-reviewer · 06-input-required.http',
    hue: 'blue',
  },
  {
    member: 'url',
    value: '"https://example.com/screenshot.png"',
    media: 'mediaType "image/png"',
    from: 'enviado por el planner · 11-errors.http',
    hue: 'violet',
    rejected: true,
  },
];

module.exports = figure('fig-four-parts', {
  height: 384,
  title: 'Cuatro clases de part',
  desc: 'Arriba: un part contiene exactamente uno de cuatro miembros de contenido, text, raw, url o data, y cada clase también puede portar mediaType, filename y metadata. Abajo, cuatro parts de las capturas en el orden en que se enviaron: el archivo refunds.diff que el planner envió como raw base64 con media type text/x-diff, la pregunta de code-reviewer como text, los hallazgos de review como un data part con media type application/json, y un part url etiquetado image/png que code-reviewer rechaza con el error -32005 CONTENT_TYPE_NOT_SUPPORTED.',
}, f => {
  f.kicker(20, 18, 'Un part contiene exactamente uno de');
  f.kicker(344, 18, 'Opcional en cada clase');
  ['text', 'raw', 'url', 'data'].forEach((member, index) => f.box({ x: 20 + index * 76, y: 26, w: 68, h: 30, hue: 'green', title: member }));
  [['mediaType', 344, 92], ['filename', 444, 84], ['metadata', 536, 84]].forEach(([field, x, w]) => f.box({ x, y: 26, w, h: 30, hue: 'green', title: field, weight: 400 }));
  f.kicker(20, 76, 'Cuatro parts de las capturas, en el orden en que se enviaron');
  let beat = 0;
  rows.forEach((row, index) => {
    const y = 84 + index * 74;
    f.beat(++beat);
    f.box({ x: 20, y, w: 68, h: 66, hue: 'green', title: row.member, titleSize: 13 });
    f.rect(88, y, 532, 66, { fill: color('paper'), stroke: color('panel-edge') });
    const first = f.text(100, y + 21, row.value, { size: 11.5 });
    if (row.note) f.text(first.right + 10, y + 21, row.note, { size: 11, serif: true, hue: 'ink-soft' });
    f.text(100, y + 39, row.media, { size: 11, hue: 'green' });
    f.text(100, y + 57, row.from, { size: 11, serif: true, hue: row.hue });
    if (row.rejected) {
      f.beat(++beat);
      f.box({ x: 396, y: y + 9, w: 214, h: 48, hue: 'rose', title: 'CONTENT_TYPE_NOT_SUPPORTED', titleSize: 12, sub: 'rechazado con el error -32005' });
    }
  });
  for (const row of rows) if (measure(row.from, 11, true) > 510) throw new Error('fig-four-parts: provenance line too wide');
});
