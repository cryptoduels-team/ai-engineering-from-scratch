'use strict';

const { figure } = require('../../../_shared/figkit.js');

const SCALE = 600 / 50;

module.exports = figure('fig-3-2', {
  height: 300,
  title: 'El mismo Mac, dos divisiones de memoria',
  desc: 'Dos barras en una escala de 0 a 50 GB. El run exploratorio 2 vio 38.29 GB libres y dio 33.39 GB al KV pool con mem_fraction_static 0.872, dejando 4.90 GB, y crasheó con Insufficient Memory en concurrencia 32. El run del kit vio 48.49 GB libres y dio 19.39 GB al pool con 0.4, dejando 29.10 GB, y terminó 128 peticiones en concurrencia 32.',
}, f => {
  const bars = [
    { y: 40, label: 'run exploratorio 2 · fracción 0.872 (automática)', free: 38.29, kv: 33.39, result: 'Insufficient Memory en concurrencia 32, servidor matado', fail: true },
    { y: 170, label: 'kit de captura · --mem-fraction-static 0.4', free: 48.49, kv: 19.39, result: '128 de 128 peticiones terminaron en concurrencia 32', fail: false },
  ];
  for (const bar of bars) {
    f.kicker(20, bar.y - 12, bar.label);
    const kvWidth = bar.kv * SCALE;
    const restWidth = (bar.free - bar.kv) * SCALE;
    f.rect(20, bar.y, kvWidth, 44, { hue: 'green' });
    f.text(30, bar.y + 27, `KV pool ${bar.kv.toFixed(2)} GB`, { size: 12, hue: 'green', weight: 700 });
    f.rect(20 + kvWidth, bar.y, restWidth, 44, { hue: bar.fail ? 'rose' : 'grey', dash: bar.fail ? 'dashed' : undefined });
    if (restWidth > 160) f.text(30 + kvWidth, bar.y + 27, `sobran para activaciones ${(bar.free - bar.kv).toFixed(2)} GB`, { size: 11.5, serif: true });
    else f.text(20, bar.y + 64, `sobran para activaciones y otros programas: ${(bar.free - bar.kv).toFixed(2)} GB`, { size: 11.5, serif: true, hue: 'rose' });
    f.text(20, bar.y + (bar.fail ? 84 : 64), bar.result, { size: 11.5, hue: bar.fail ? 'rose' : 'ink-soft', serif: true });
  }
  f.rule(20, 276, 620, 276, { hue: 'ink-mute' });
  [0, 10, 20, 30, 40, 50].forEach(gb => {
    const x = 20 + gb * SCALE;
    f.rule(x, 272, x, 280, { hue: 'ink-mute' });
    f.text(x, 294, `${gb} GB`, { size: 11, anchor: gb === 0 ? 'start' : gb === 50 ? 'end' : 'middle', hue: 'ink-mute' });
  });
});