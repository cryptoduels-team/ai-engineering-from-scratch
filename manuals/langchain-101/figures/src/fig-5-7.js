'use strict';

const path = require('path');
const { figure, color } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const data = load(path.join(__dirname, '../../capture/lab/summary/demos-mac.json'));
const steps = data.assistant.default;
const names = ['recordar', 'pedir envío', 'aprobar', 'reanudar', 'aprobar de nuevo', 'tercer turn', 'thread nuevo t2'];
const X0 = 216;
const COL = 81;
const ROW = 40;
const Y0 = 62;
const cols = [
  [['siguiente', 'nodo'], s => (s.next.length ? s.next[0] : 'ninguno'), 'amber'],
  [['check-', 'points'], s => String(s.checkpoints), 'teal'],
  [['aprobaciones', 'en espera'], s => String(s.pending), 'amber'],
  [['send_email', 'runs'], s => String(s.attempts), 'green'],
  [['emails', 'enviados'], s => String(s.sent), 'teal'],
];

module.exports = figure('fig-5-7', {
  height: 418,
  title: 'Siete procesos del asistente, y qué dejó cada uno',
  desc: `Una tabla con una fila por cada uno de los siete procesos de la ejecución del asistente en el Mac, y una columna por cada conteo leído cuando el proceso terminó. El proceso 3 aprobó el email, lo envió, y fue matado con exit code ${steps[2].exit}. El proceso 4 reanudó y encontró la misma aprobación esperando otra vez. El proceso 5 aprobó de nuevo, send_email corrió una segunda vez, y la verificación de la llave saltó el envío. Al final send_email había corrido ${steps[6].attempts} veces y el outbox guardó ${steps[6].sent} email. El proceso 7 en un thread nuevo todavía encontró ${steps[6].memories} memorias en el store.`,
}, f => {
  cols.forEach(([head], c) => head.forEach((line, k) => f.text(X0 + c * COL + (COL - 8) / 2, 22 + k * 15, line, { size: 11, anchor: 'middle', hue: 'ink-soft', weight: 700 })));
  steps.forEach((s, i) => {
    const y = Y0 + i * ROW;
    f.text(20, y + 21, `${i + 1}`, { size: 12, weight: 700, hue: s.exit ? 'rose' : 'ink' });
    f.text(40, y + 21, names[i], { size: 11.5, hue: s.exit ? 'rose' : 'ink' });
    if (s.exit !== 0) {
      f.rect(X0, y, 5 * COL - 8, ROW - 8, { fill: color('rose-fill'), stroke: color('rose-ink'), dash: 'dashed' });
      f.text(X0 + 10, y + 21, `SIGKILL, exit ${s.exit}: email enviado, step sin guardar`, { size: 11.5, hue: 'rose', weight: 700 });
      return;
    }
    cols.forEach(([, value, hue], c) => {
      const x = X0 + c * COL;
      f.rect(x, y, COL - 8, ROW - 8, { fill: color(`${hue}-fill`), stroke: color(`${hue}-ink`) });
      f.text(x + (COL - 8) / 2, y + 21, value(s), { size: 12, anchor: 'middle', hue, weight: 700 });
    });
  });
  f.text(20, Y0 + 7 * ROW + 16, 'Cada fila es un proceso Python nuevo, en el thread t1 salvo indicación.', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, Y0 + 7 * ROW + 34, 'Los conteos se leyeron cuando el proceso terminó. send_email corrió dos veces y', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, Y0 + 7 * ROW + 52, 'se envió un email, porque la segunda ejecución encontró su tool_call_id en', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, Y0 + 7 * ROW + 70, 'el outbox. Los checkpoints cuentan las filas del thread en esa fila.', { size: 11, serif: true, hue: 'ink-soft' });
});
