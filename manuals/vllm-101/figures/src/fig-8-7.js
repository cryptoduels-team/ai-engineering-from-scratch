'use strict';

const { figure } = require('../../../_shared/figkit.js');

const out = [
  ['Paris', 12095], ['.', 13], ['The', 576], ['capital', 6722], ['of', 315], ['Italy', 15344],
  ['is', 374], ['Rome', 21718], ['.', 13], ['The', 576], ['capital', 6722], ['of', 315],
];

module.exports = figure('fig-8-7', {
  height: 400,
  title: 'Un pase de verify conserva los drafts hasta el primer rechazo, más un token',
  desc: 'Arriba: un proposer redacta tres tokens, el modelo target los revisa en un pase, conserva los dos primeros, rechaza el tercero y agrega su propio token. Abajo: una petición real con Qwen3-8B en nuestra L4 y EAGLE3 con tres drafts por paso escribió 12 tokens. Uno vino del prefill y 11 de 6 pases de verify, que conservaron 5 de 18 drafts.',
}, f => {
  f.kicker(20, 18, 'la regla, por posición');
  ['draft 1', 'draft 2', 'draft 3'].forEach((t, i) => f.box({ x: 20 + i * 130, y: 28, w: 116, h: 36, hue: 'violet', title: t }));
  const verdict = [['conservado', 'green'], ['conservado', 'green'], ['rechazado', 'rose']];
  verdict.forEach(([t, hue], i) => {
    f.arrow([78 + i * 130, 64], [78 + i * 130, 95], { style: 'model' });
    f.box({ x: 20 + i * 130, y: 96, w: 116, h: 36, hue, dash: hue === 'rose' ? 'dashed' : undefined, title: t });
  });
  f.box({ x: 410, y: 96, w: 140, h: 36, hue: 'plum', title: 'token target' });
  f.arrow([396, 114], [409, 114], { style: 'model' });
  f.text(20, 158, 'Un pase del target escribe los drafts conservados y un token propio.', { size: 11.5, serif: true, hue: 'ink-soft' });
  f.kicker(20, 196, 'una petición real: Qwen3-8B en nuestra L4, EAGLE3, 3 drafts');
  out.forEach(([t, id], i) => {
    const x = 20 + (i % 6) * 100;
    const y = 206 + Math.floor(i / 6) * 54;
    f.box({ x, y, w: 92, h: 44, hue: i === 0 ? 'plum' : 'green', title: t, sub: String(id), titleSize: 12 });
  });
  f.text(20, 336, 'El token 1 vino del prefill. Los otros 11 vinieron de 6 pases de verify.', { size: 11.5, serif: true, hue: 'ink-soft' });
  f.text(20, 358, 'Drafts conservados por pase: 0 en 3 pases, 1 en 2 pases, 3 en 1 pase.', { size: 11.5, serif: true, hue: 'ink-soft' });
  f.text(20, 380, 'Así se conservaron 5 de 18 drafts, unos 1.8 tokens por pase.', { size: 11.5, serif: true, hue: 'ink-soft' });
});