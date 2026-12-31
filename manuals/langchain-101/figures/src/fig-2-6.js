'use strict';

const path = require('path');
const { figure, color } = require('../../../_shared/figkit.js');
const { chart, load } = require('../../../_shared/chart.js');

const data = load(path.join(__dirname, '../../capture/lab/internals/09-growth/growth.json'));
const plainRow = data.rows.sqlite;
const deltaRow = data.rows['sqlite-delta'];
const plain = plainRow.row_bytes;
const delta = deltaRow.row_bytes;
if (plain.length !== delta.length) throw new Error('fig-2-6: the two runs have different row counts');
const snapshots = delta.map((b, i) => [i, b]).filter(([, b]) => b > 10 * Math.min(...delta.slice(1)));
const typical = [...delta].sort((a, b) => a - b)[Math.floor(delta.length / 2)];
const mb = v => `${(v / 1e6).toFixed(2)} MB`;
const thread = r => Number(r.checkpoint_bytes_total) + Number(r.writes_bytes);
const ratio = thread(plainRow) / thread(deltaRow);

module.exports = figure('fig-2-6', {
  height: 380,
  title: 'Bytes de cada fila de checkpoint, mensajes simples contra DeltaChannel',
  desc: `Bytes de cada fila de la tabla de checkpoints de SqliteSaver, en orden, para una ejecución de create_agent de ${plainRow.tool_round_trips} idas y vueltas reales de herramienta con Qwen3 4B en el guest servidor x86, una vez con el canal add_messages simple y una vez con un state_schema cuyos mensajes usan DeltaChannel. Cada punto es una fila, ${plain.length} filas por ejecución. Las filas simples crecen en línea recta de ${plain[1]} a ${plain[plain.length - 1]} bytes, ${plainRow.checkpoint_bytes_total} bytes en total. Las filas de DeltaChannel se mantienen cerca de ${typical} bytes, excepto ${snapshots.length} filas de snapshot en las posiciones ${snapshots.map(s => s[0]).join(' y ')} de ${snapshots.map(s => s[1]).join(' y ')} bytes, ${deltaRow.checkpoint_bytes_total} bytes en total. Con la tabla de escrituras, el thread simple guarda ${ratio.toFixed(1)} veces los bytes del thread de DeltaChannel.`,
}, f => {
  const c = chart(f, { x: 70, y: 44, w: 420, h: 250, xDomain: [0, 210], yDomain: [0, 100000], xTicks: [0, 50, 100, 150, 200], yTicks: [0, 20000, 40000, 60000, 80000, 100000], yFormat: v => `${v / 1000} KB`, xLabel: 'fila de checkpoint, en orden', yLabel: 'bytes de la fila' });
  f.beat(1);
  plain.forEach((b, i) => f.dot(c.px(i), c.py(b), { hue: 'teal', r: 1.5 }));
  f.beat(2);
  delta.forEach((b, i) => f.dot(c.px(i), c.py(b), { hue: 'indigo', r: 1.5 }));
  f.beat(3);
  const last = plain.length - 1;
  f.text(c.px(last) + 12, c.py(plain[last]) + 16, 'mensajes simples', { size: 11.5, weight: 700, hue: 'teal' });
  f.text(c.px(last) + 12, c.py(plain[last]) + 31, `${mb(Number(plainRow.checkpoint_bytes_total))} en total`, { size: 11, serif: true, hue: 'ink-soft' });
  f.text(c.px(last) + 12, c.py(typical) - 30, 'DeltaChannel', { size: 11.5, weight: 700, hue: 'indigo' });
  f.text(c.px(last) + 12, c.py(typical) - 15, `${mb(Number(deltaRow.checkpoint_bytes_total))} en total`, { size: 11, serif: true, hue: 'ink-soft' });
  const lx = c.px(64);
  const ly = c.py(13000);
  f.text(lx, ly, 'filas de snapshot de DeltaChannel', { size: 11, hue: 'indigo' });
  f.text(lx, ly + 15, 'una cada 100 updates', { size: 11, serif: true, hue: 'ink-soft' });
  snapshots.forEach(([i, b]) => {
    f.emit(`<circle cx="${c.px(i).toFixed(1)}" cy="${c.py(b).toFixed(1)}" r="4" fill="none" stroke="${color('indigo-ink')}" stroke-width="1.5"/>`);
    f.leader([lx + 40, ly - 12], [c.px(i) + (i > 150 ? -2 : 3), c.py(b) + 4], { hue: 'indigo' });
  });
  f.beat(0);
  f.text(70, 356, `thread completo con escrituras: ${mb(thread(plainRow))} simple, ${mb(thread(deltaRow))} DeltaChannel, ${ratio.toFixed(1)} veces menos`, { size: 11, serif: true, hue: 'ink-soft' });
});
