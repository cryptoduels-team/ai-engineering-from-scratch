'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-4-8', {
  height: 330,
  title: 'Una petición restringida desde la llegada hasta el muestreo',
  desc: 'Una petición con un json_schema llega al grammar manager, que busca la clave json más schema en la grammar cache. Con un hit la petición va directo a la waiting queue. Con un miss, la compilación corre en un thread pool y la petición espera en la grammar queue hasta que la grammar esté lista en cada rank. Durante cada paso de decode la grammar llena un bitmask del vocabulario que enmascara los logits antes de que el sampler elija un token, y luego la grammar acepta el token.',
}, f => {
  const req = f.box({ x: 20, y: 30, w: 190, h: 48, hue: 'olive', title: 'petición', sub: 'sampling_params.json_schema' });
  const cache = f.box({ x: 240, y: 30, w: 170, h: 48, hue: 'blue', title: 'grammar cache', sub: 'key ("json", schema)' });
  const waiting = f.box({ x: 460, y: 30, w: 160, h: 48, hue: 'amber', title: 'waiting queue', sub: 'puede ser programada' });
  f.arrow(req.right(), [239, 54], { style: 'call' });
  f.arrow(cache.right(), [459, 54], { style: 'state', label: 'hit' });
  const pool = f.box({ x: 240, y: 130, w: 170, h: 48, hue: 'blue', title: 'thread pool', sub: 'compila, da un future' });
  const gq = f.box({ x: 460, y: 130, w: 160, h: 48, hue: 'amber', title: 'grammar queue', sub: '¿lista en cada rank?' });
  f.arrow(cache.bottom(), pool.top(), { style: 'call', label: 'miss' });
  f.arrow(pool.right(), [459, 154], { style: 'state' });
  f.arrow(gq.top(), waiting.bottom(), { style: 'state', label: 'ready' });
  const logits = f.box({ x: 20, y: 240, w: 170, h: 48, hue: 'violet', title: 'logits', sub: 'una fila por petición' });
  const mask = f.box({ x: 240, y: 240, w: 170, h: 48, hue: 'blue', title: 'vocab bitmask', sub: 'tokens inválidos fuera' });
  const sampler = f.box({ x: 460, y: 240, w: 160, h: 48, hue: 'violet', title: 'sampler', sub: 'elige un token válido' });
  f.arrow(logits.right(), [239, 264], { style: 'model' });
  f.arrow(mask.right(), [459, 264], { style: 'model' });
  f.kicker(20, 226, 'cada paso de decode');
  f.text(20, 316, 'tras el muestreo, la grammar acepta el token y avanza su estado', { size: 11, serif: true, hue: 'ink-soft' });
});
