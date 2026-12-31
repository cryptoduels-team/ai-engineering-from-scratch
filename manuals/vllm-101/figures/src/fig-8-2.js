'use strict';

const { figure } = require('../../../_shared/figkit.js');

const steps = [
  { decode: 8, prefill: 2040, label: 'paso 1' },
  { decode: 8, prefill: 2040, label: 'paso 2' },
  { decode: 8, prefill: 16, label: 'paso 3' },
];

module.exports = figure('fig-8-2', {
  height: 250,
  title: 'Un presupuesto de 2,048 tokens por paso: la decodificación primero, los chunks del prompt llenan el resto',
  desc: 'Tres pasos del planificador con el presupuesto por defecto de 2,048 tokens. Ocho peticiones en curso toman un token de decodificación cada una, y un prompt nuevo de 4,096 tokens llena el resto en chunks de 2,040 tokens. En el paso 3 corren los últimos 16 tokens del prompt, y la petición nueva empieza a decodificar en el paso 4.',
}, f => {
  const scale = 520 / 2048;
  f.kicker(20, 18, 'presupuesto de cada paso, --max-num-batched-tokens 2048');
  steps.forEach((s, index) => {
    const y = 34 + index * 58;
    f.text(20, y + 24, s.label, { size: 12, weight: 700 });
    const dw = Math.max(s.decode * scale, 14);
    f.rect(90, y, dw, 36, { hue: 'amber' });
    const pw = s.prefill * scale;
    f.rect(90 + dw + 2, y, pw, 36, { hue: 'plum' });
    if (pw > 200) f.text(90 + dw + 12, y + 23, `${s.prefill.toLocaleString('en-US')} tokens de prompt de la petición nueva`, { size: 11.5, hue: 'plum' });
    else f.text(160, y + 23, 'los últimos 16 tokens, la decodificación arranca en el paso 4', { size: 11.5, hue: 'ink-soft' });
    if (90 + dw + 2 + pw < 600) f.rect(90 + dw + 4 + pw, y, 600 - (90 + dw + 4 + pw) + 10, 36, { hue: 'grey', dash: 'dashed' });
  });
  f.rect(20, 214, 12, 12, { hue: 'amber' });
  f.text(40, 224, 'decodificación, un token por cada petición en curso', { size: 11.5, serif: true, hue: 'ink-soft' });
  f.rect(340, 214, 12, 12, { hue: 'plum' });
  f.text(360, 224, 'un chunk de un prompt nuevo', { size: 11.5, serif: true, hue: 'ink-soft' });
});