'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-3-6', {
  height: 290,
  title: 'Un prefijo Mamba solo reanuda en un snapshot',
  desc: 'Una conversación cacheada dibujada como una cinta de tokens de 0 a 2,048 tokens, con snapshots de estado Mamba cada 256 tokens. Una petición nueva coincide con los primeros 1,800 tokens. La KV de full-attention existe para los 1,800 tokens, pero el estado recurrente solo existe en los snapshots, así que la petición reanuda desde el snapshot de 1,792 tokens y hace prefill de nuevo de los tokens 1,792 a 1,800.',
}, f => {
  const scale = 560 / 2048;
  f.kicker(20, 20, 'conversación cacheada · 2,048 tokens');
  f.rect(40, 32, 560, 26, { hue: 'green' });
  for (let token = 0; token <= 2048; token += 256) {
    const x = 40 + token * scale;
    f.rule(x, 58, x, 70, { hue: 'teal', width: 2 });
    if (token % 512 === 0) f.text(x, 86, token.toLocaleString('en-US'), { size: 11, anchor: 'middle', hue: 'ink-mute' });
  }
  f.text(40, 106, 'marcas verde azulado: snapshots de estado Mamba, cada 256 tokens', { size: 11, serif: true, hue: 'ink-soft' });
  f.kicker(20, 140, 'petición nueva · coincide con 1,800 tokens');
  const resume = 40 + 1792 * scale;
  const match = 40 + 1800 * scale;
  f.rect(40, 152, resume - 40, 26, { hue: 'green' });
  f.rect(resume, 152, match - resume, 26, { hue: 'plum' });
  f.rule(resume, 146, resume, 186, { hue: 'teal', width: 2 });
  f.text(40, 204, 'reutilizado: 1,792 tokens, hasta el último snapshot', { size: 11.5, hue: 'green' });
  f.text(40, 224, 'prefill de nuevo: 8 tokens de 1,792 a 1,800', { size: 11.5, hue: 'plum' });
  f.text(40, 256, 'La KV de full-attention existe para cada token. El estado recurrente', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(40, 274, 'solo existe donde se guardó un snapshot.', { size: 11, serif: true, hue: 'ink-soft' });
});