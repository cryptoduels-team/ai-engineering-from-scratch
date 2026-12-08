'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-6-4', {
  height: 336,
  title: 'Cómo cache_aware elige un servidor',
  desc: 'Un flujo de decisión. Primero el gateway prueba si las cargas están desbalanceadas: la más ocupada menos la más liviana es más de 64 y la más ocupada es más de 1.5 veces la más liviana. Si sí, la petición va al servidor menos cargado. Si no, el gateway calcula la tasa de match contra su árbol de caracteres. Arriba de 0.3 la petición va al servidor con el match más largo. En 0.3 o menos va al servidor menos cargado. Cada resultado inserta el texto de la petición en el árbol.',
}, f => {
  const request = f.box({ x: 230, y: 12, w: 180, h: 32, hue: 'olive', title: 'texto de la petición' });
  const balance = f.box({ x: 150, y: 74, w: 290, h: 50, hue: 'amber', title: '¿desbalanceado?', sub: ['max - min > 64 and max > 1.5 x min'] });
  const match = f.box({ x: 150, y: 168, w: 340, h: 50, hue: 'amber', title: '¿tasa de match > 0.3?', sub: ['matched characters / request characters'] });
  const leastA = f.box({ x: 500, y: 74, w: 130, h: 50, hue: 'blue', title: 'menos cargado', sub: ['servidor'] });
  const longest = f.box({ x: 150, y: 262, w: 200, h: 50, hue: 'blue', title: 'match más largo', sub: ['servidor del árbol'] });
  const leastB = f.box({ x: 410, y: 262, w: 220, h: 50, hue: 'blue', title: 'menos cargado', sub: ['al azar entre empates'] });
  f.arrow([320, request.y + request.h], [320, balance.y - 1], { style: 'call' });
  f.arrow(balance.right(), [leastA.x - 1, balance.cy], { style: 'call', label: 'sí', labelX: 470 });
  f.arrow([320, balance.y + balance.h], [320, match.y - 1], { style: 'call', label: 'no' });
  f.arrow([250, match.y + match.h], [250, longest.y - 1], { style: 'call', label: 'sí' });
  f.arrow([470, match.y + match.h], [470, leastB.y - 1], { style: 'call', label: 'no' });
  f.text(20, 98, 'paso 1', { size: 11, hue: 'ink-mute' });
  f.text(20, 192, 'paso 2', { size: 11, hue: 'ink-mute' });
  f.text(20, 286, 'paso 3', { size: 11, hue: 'ink-mute' });
  f.text(20, 330, 'cada resultado inserta el texto de la petición bajo el servidor elegido', { size: 11, serif: true, hue: 'ink-soft' });
});
