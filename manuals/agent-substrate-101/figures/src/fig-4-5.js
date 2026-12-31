'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

const SLOT = 30;
const GAP = 6;

function slots(f, x, y, count, perRow, style, size = SLOT) {
  for (let i = 0; i < count; i += 1) {
    const cx = x + (i % perRow) * (size + GAP);
    const cy = y + Math.floor(i / perRow) * (size + GAP);
    f.rect(cx, cy, size, size, style);
  }
}

module.exports = figure('fig-4-5', {
  height: 330,
  title: 'Los actores en running por worker siguen la CPU que reporta el worker',
  desc: 'Dos columnas. A la izquierda, cada uno de dos workers con un límite de 2 CPUs reporta 2000 millicores y retiene dos actores que declaran 1 CPU cada uno. Un quinto actor no tiene espacio y su petición regresa 503 tras 5.06 segundos. A la derecha, un worker kagent sin límites en un node con 16 vCPUs reporta 16000 millicores. Con 24 turnos al mismo tiempo, 16 actores corren y 8 esperan.',
}, f => {
  f.kicker(20, 18, 'Límites fijados: cpu 2, memory 3Gi');
  f.kicker(336, 18, 'Sin límites, node con 16 vCPUs');
  f.rule(320, 8, 320, 322, { dash: 'dashed' });

  const running = { fill: color('green-fill'), stroke: color('green-ink') };
  const waiting = { fill: 'none', stroke: color('amber-ink'), dash: 'dashed' };
  const refused = { fill: color('rose-fill'), stroke: color('rose-ink'), dash: 'dashed' };

  f.rect(20, 34, 130, 92, { hue: 'violet' });
  f.text(85, 52, 'worker bzgjd', { size: 11.5, anchor: 'middle', weight: 700 });
  slots(f, 49, 62, 2, 2, running);
  f.text(85, 114, 'CPU 2000/2000', { size: 11, anchor: 'middle', hue: 'ink-soft' });
  f.rect(162, 34, 130, 92, { hue: 'violet' });
  f.text(227, 52, 'worker f65dl', { size: 11.5, anchor: 'middle', weight: 700 });
  slots(f, 191, 62, 2, 2, running);
  f.text(227, 114, 'CPU 2000/2000', { size: 11, anchor: 'middle', hue: 'ink-soft' });

  slots(f, 49, 150, 1, 1, refused);
  f.text(90, 162, 'quinto actor b0-5', { size: 11.5, weight: 700, hue: 'rose' });
  f.text(90, 178, '503 tras 5.06 s', { size: 11, hue: 'rose' });
  f.text(20, 218, 'capacidad: 2 workers x 2 CPUs = 4 actores', { size: 11.5 });
  f.text(20, 236, 'cada actor declara 1000 millicores', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 252, 'la memoria no era el límite: 512Mi de 3008Mi', { size: 11, serif: true, hue: 'ink-soft' });

  f.rect(336, 34, 284, 196, { hue: 'violet' });
  f.text(478, 52, 'worker kagent-default', { size: 11.5, anchor: 'middle', weight: 700 });
  slots(f, 345, 62, 16, 8, running, 28);
  f.text(478, 146, 'CPU 16000/16000, corren 16 turnos', { size: 11, anchor: 'middle', hue: 'ink-soft' });
  slots(f, 345, 162, 8, 8, waiting, 28);
  f.text(478, 210, '8 turnos más esperan CPU libre', { size: 11, anchor: 'middle', hue: 'amber' });
  f.text(336, 252, '24 turnos a la vez, todos completos', { size: 11.5 });
  f.text(336, 270, 'en 4.3 a 7.8 s en la run de kagent', { size: 11, serif: true, hue: 'ink-soft' });

  const legend = [[running, 'actor en running, 1 CPU', 20], [waiting, 'esperan', 180], [refused, 'rechazado', 244]];
  for (const [style, label, x] of legend) {
    f.rect(x, 298, 14, 12, style);
    f.text(x + 20, 308, label, { size: 11, serif: true, hue: 'ink-soft' });
  }
});
