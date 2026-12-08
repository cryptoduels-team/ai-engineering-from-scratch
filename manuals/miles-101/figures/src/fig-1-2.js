'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-1-2', {
  height: 330,
  title: 'Un motor muerto no detiene el trabajo',
  desc: 'Dos corridas en un solo eje de tiempo. Sin watchdog, el motor se detuvo al inicio, y el loop de rollout registró entonces 200,533 errores HTTP 503 durante 63 minutos mientras la GPU no hacía nada, hasta que detuvimos el contenedor. Con watchdog.sh, un contenedor de prueba que registró el mismo error sin pausa se detuvo a los 183 segundos, cuando seis checks seguidos encontraron más de 100 errores. Una corrida saludable de 16 respuestas registró ráfagas de este error de hasta 60 segundos, dos de ellas separadas 45 segundos. Una repetición de esa corrida la detuvo en más de la mitad de los casos con seis checks y en ninguno con diez, así que ejecutamos el watchdog con diez.',
}, f => {
  const x0 = 150;
  const w = 470;
  const px = minutes => x0 + (minutes / 65) * w;
  f.kicker(20, 28, 'minutos después de que el motor se detuvo');
  for (const t of [0, 15, 30, 45, 60]) {
    f.rule(px(t), 232, px(t), 240, { hue: 'ink' });
    f.text(px(t), 254, String(t), { size: 11, anchor: 'middle', hue: 'ink-soft' });
  }

  f.text(20, 82, 'sin watchdog', { size: 12, weight: 700 });
  f.text(20, 100, 'el trabajo sigue', { size: 11, serif: true, hue: 'ink-soft' });
  f.rect(px(0), 62, px(63) - px(0), 44, { hue: 'rose', dash: 'dashed' });
  f.text(px(31.5), 82, '200,533 líneas de HTTP 503 desde /generate', { size: 11.5, anchor: 'middle', hue: 'rose', weight: 700 });
  f.text(px(31.5), 98, 'GPU ociosa, sin fallo reportado', { size: 11, anchor: 'middle', serif: true, hue: 'ink-soft' });
  f.text(px(63), 124, 'lo detenemos a los 63 min', { size: 11, anchor: 'end', serif: true, hue: 'ink-soft' });

  f.text(20, 172, 'watchdog.sh test', { size: 12, weight: 700 });
  f.text(20, 190, 'necesita 6 checks malos', { size: 11, serif: true, hue: 'ink-soft' });
  f.rect(px(0), 152, px(3.05) - px(0), 44, { hue: 'rose', dash: 'dashed' });
  f.arrow([px(3.05) + 2, 174], [px(9), 174], { style: 'state' });
  f.text(px(9) + 2, 214, 'el watchdog detiene el contenedor', { size: 11, serif: true, hue: 'amber' });
  f.box({ x: px(9) + 2, y: 152, w: 250, h: 44, hue: 'amber', title: 'exit 1 tras 183 s', sub: ['más de 100 errores en seis checks'] });

  f.text(20, 290, 'Inicia toda corrida desatendida con un watchdog. El trabajo solo nunca falla.', { size: 12, serif: true });
  f.text(20, 312, 'Los ráfagas saludables venían separadas 45 s, así que seis checks son pocos. Úsalo con diez.', { size: 12, serif: true, hue: 'ink-soft' });
});