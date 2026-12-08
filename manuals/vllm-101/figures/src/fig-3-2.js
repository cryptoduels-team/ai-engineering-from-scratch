'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-3-2', {
  height: 270,
  title: 'Un hit de prefijo reutiliza bloques completos de 16 tokens hasta la primera diferencia',
  desc: 'Dos prompts comparten un system prompt. Cada bloque completo de 16 tokens recibe un hash que incluye el hash del bloque anterior. El segundo prompt encuentra los primeros tres hashes de bloque en el mapa y reutiliza esos bloques. Su cuarto bloque difiere, así que la cadena se detiene y el resto se calcula.',
}, f => {
  f.kicker(20, 18, 'petición A, ya servida');
  f.kicker(620, 122, 'petición B, llega después', { anchor: 'end' });
  const labels = ['h1', 'h2', 'h3', 'h4a', 'h5a'];
  const labelsB = ['h1', 'h2', 'h3', 'h4b', 'h5b'];
  for (let i = 0; i < 5; i += 1) {
    f.box({ x: 20 + i * 120, y: 28, w: 108, h: 46, hue: 'green', title: `bloque ${i + 1}`, sub: labels[i] });
    const hit = i < 3;
    f.box({ x: 20 + i * 120, y: 128, w: 108, h: 46, hue: hit ? 'green' : 'plum', dash: hit ? undefined : 'dashed', title: hit ? 'cache hit' : 'calcular', sub: labelsB[i] });
  }
  for (let i = 0; i < 3; i += 1) f.arrow([74 + i * 120, 127], [74 + i * 120, 75], { style: 'reply' });
  f.text(446, 98, 'difiere aquí: para', { size: 11.5, hue: 'rose', weight: 700 });
  f.text(20, 206, 'Cada hash cubre sus 16 tokens y el hash anterior, así que h3 nombra los primeros 48 tokens.', { size: 11.5, serif: true, hue: 'ink-soft' });
  f.text(20, 228, 'Una parte compartida de 20 tokens da un bloque cacheado, y 4 tokens siempre se calculan.', { size: 11.5, serif: true, hue: 'ink-soft' });
  f.text(20, 250, 'Pon la parte compartida primero, en el mismo orden, para mantener la cadena larga.', { size: 11.5, serif: true, hue: 'ink-soft' });
});