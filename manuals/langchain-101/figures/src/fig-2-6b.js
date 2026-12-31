'use strict';

const path = require('path');
const { figure, color } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const data = load(path.join(__dirname, '../../capture/lab/internals/08-costs/breakdown.json'));
const ROWS = ['none/async', 'memory/async', 'memory/sync', 'memory/exit', 'sqlite/async', 'sqlite/sync', 'sqlite/exit'];
const NAME = { none: 'sin saver', memory: 'InMemorySaver', sqlite: 'SqliteSaver' };
const LOOP = ['prepare_next_tasks', 'apply_writes', 'loop._put_checkpoint', 'loop.put_writes'];
const bars = ROWS.map(key => {
  const row = data.rows[key];
  if (!row) throw new Error(`fig-2-6b: no row ${key}`);
  const [saver, mode] = key.split('/');
  const S = row.supersteps_median;
  return {
    saver: NAME[saver],
    mode,
    total: row.framework_ms_per_superstep_median,
    loop: LOOP.reduce((a, k) => a + (row[k] ? row[k].total_ms : 0), 0) / S,
    share: row.framework_share_pct_median,
    wall: row.wall_s.median,
  };
});
const lo = Math.min(...bars.map(b => b.total));
const hi = Math.max(...bars.map(b => b.total));
const shareLo = Math.min(...bars.map(b => b.share));
const shareHi = Math.max(...bars.map(b => b.share));

const X0 = 200;
const W = 320;
const MAXV = 6;
const X = v => X0 + (v / MAXV) * W;
const Y0 = 64;
const RH = 34;

module.exports = figure('fig-2-6b', {
  height: 400,
  title: 'Tiempo de framework por superstep, por saver y modo de durabilidad',
  desc: `Siete barras horizontales, una por saver y modo de durabilidad, para una ejecución de create_agent de ${data.k} idas y vueltas de herramienta con Qwen3 4B en el guest servidor x86, 22 supersteps, ${data.n} ejecuciones por fila, medianas. El guest estaba cargado, así que lee la proporción y el orden de las barras, no los milisegundos. El tiempo de framework es el tiempo total menos el tiempo dentro de la llamada a Ollama y la función de herramienta. Cada barra da milisegundos por superstep: ${bars.map(b => `${b.saver} ${b.mode} ${b.total.toFixed(2)}`).join(', ')}. La parte índigo son las funciones del bucle: planificar, aplicar, construir el checkpoint, y registrar las escrituras de tarea. La parte gris es el resto: los wrappers de nodo y el trabajo del saver que el bucle espera. La columna derecha es la proporción de framework del tiempo total, ${shareLo} a ${shareHi} por ciento, en ejecuciones de unos ${bars[0].wall.toFixed(1)} s que llenó el modelo.`,
}, f => {
  f.kicker(20, 24, 'saver, modo');
  f.text(X0, 24, 'ms de framework por superstep', { size: 11, serif: true, hue: 'ink-soft' });
  f.kicker(620, 24, 'proporción', { anchor: 'end' });
  f.text(620, 40, 'del total', { size: 11, serif: true, hue: 'ink-soft', anchor: 'end' });
  for (let t = 0; t <= MAXV; t += 2) {
    f.rule(X(t), Y0 - 14, X(t), Y0 + ROWS.length * RH - 10, { hue: 'ink-mute', opacity: 0.25 });
    f.text(X(t), Y0 + ROWS.length * RH + 6, `${t} ms`, { size: 11, anchor: 'middle', hue: 'ink-soft' });
  }
  bars.forEach((b, r) => {
    const y = Y0 + r * RH;
    f.beat(r + 1);
    f.text(20, y + 4, b.saver, { size: 11.5, hue: 'teal' });
    f.text(134, y + 4, b.mode, { size: 11.5, hue: 'amber' });
    f.rect(X(0), y - 8, X(b.loop) - X(0), 14, { hue: 'indigo' });
    f.rect(X(b.loop), y - 8, X(b.total) - X(b.loop), 14, { hue: 'grey' });
    f.text(X(b.total) + 6, y + 4, `${b.total.toFixed(2)} ms`, { size: 11, hue: 'ink-soft', knock: true });
    f.text(620, y + 4, `${b.share.toFixed(3)} %`, { size: 11.5, anchor: 'end', weight: 700, hue: 'ink' });
  });
  f.beat(0);
  const ky = Y0 + ROWS.length * RH + 40;
  f.rect(20, ky - 11, 22, 14, { hue: 'indigo' });
  f.text(48, ky, 'bucle: planificar, aplicar, checkpoint, escrituras de tarea', { size: 11, serif: true, hue: 'ink-soft' });
  f.rect(20, ky + 11, 22, 14, { hue: 'grey' });
  f.text(48, ky + 22, 'resto: wrappers de nodo, esperas del saver al bucle', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, ky + 50, `el modelo llenó el otro ${(100 - shareHi).toFixed(2)} por ciento o más de cada ejecución de ${bars[0].wall.toFixed(1)} s`, { size: 11, hue: 'plum' });
});
