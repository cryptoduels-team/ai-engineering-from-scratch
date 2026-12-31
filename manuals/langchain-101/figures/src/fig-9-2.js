'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const lab = path.join(__dirname, '../../capture/lab/prodapp-mac/summary');
const loadData = load(path.join(lab, 'load-mac.json'));
const iso = load(path.join(lab, 'service-mac.json')).isolation;
const cell = loadData.cells.find(c => c.workers === 1 && c.users === Math.max(...loadData.cells.map(x => x.users)));
const per = name => (cell.checkpoint_rows[name] / cell.runs).toFixed(2);
const kb = (cell.checkpoint_data_bytes_per_run / 1000).toFixed(1);

module.exports = figure('fig-9-2', {
  height: 430,
  title: 'Las filas de Postgres del servicio, y las dos verificaciones que separan a los usuarios',
  desc: `Tablas del servicio y del namespace del store, con las filas escritas por cada ejecución en la prueba de carga con ${cell.users} usuarios y un worker: checkpoints ${per('checkpoints')}, checkpoint_blobs ${per('checkpoint_blobs')}, checkpoint_writes ${per('checkpoint_writes')}, unos ${kb} KB de datos de fila. Una petición por el thread de otro usuario recibió ${iso.bob_state} en state, ${iso.bob_run} en runs y ${iso.bob_approve} en approve. Las herramientas leen el user de runtime.context.`,
}, f => {
  f.kicker(16, 22, 'petición HTTP');
  const req = f.box({ x: 16, y: 34, w: 150, hue: 'violet', title: 'Bearer tok-bob', sub: ['thread id de alice'] });
  const gate = f.box({ x: 16, y: 118, w: 150, hue: 'amber', title: 'owned()', sub: ['threads.user_id', '¿igual al llamador?'] });
  f.arrow(req.bottom(), [req.cx, gate.y - 1], { style: 'call' });
  const deny = f.box({ x: 16, y: 222, w: 150, hue: 'rose', title: `${iso.bob_state}`, sub: ['thread no encontrado', 'state, runs, approve'] });
  f.arrow(gate.bottom(), [gate.cx, deny.y - 1], { style: 'fail', label: 'no' });

  f.kicker(214, 22, 'Postgres, un pool');
  const rows = [
    ['threads', 'thread_id, user_id', 'una fila por thread'],
    ['checkpoints', 'thread_id, checkpoint_id', `${per('checkpoints')} filas por run`],
    ['checkpoint_blobs', 'thread_id, channel, version', `${per('checkpoint_blobs')} filas por run`],
    ['checkpoint_writes', 'thread_id, task_id, idx', `${per('checkpoint_writes')} filas por run`],
    ['store', 'prefix memories.<user>, key', 'una fila por nota'],
    ['orders, refunds, tickets', 'user_id, idempotency_key', 'tablas de la app'],
  ];
  const boxes = rows.map(([title, key, note], i) => {
    const b = f.box({ x: 214, y: 34 + i * 58, w: 230, h: 48, hue: 'teal', title, sub: [key], align: 'left' });
    f.text(452, 34 + i * 58 + 30, note, { size: 11, serif: true, hue: 'ink-soft' });
    return b;
  });
  f.arrow(gate.right(18), [boxes[0].x - 1, boxes[0].y + 22], { style: 'call', label: 'lee' });
  f.text(452, 34 + 5 * 58 + 60, `${kb} KB de filas por ejecución`, { size: 11, serif: true, hue: 'teal' });
  f.text(452, 34 + 2 * 58 + 44, 'sin columna de usuario', { size: 11, serif: true, hue: 'rose' });

  const tool = f.box({ x: 16, y: 318, w: 150, hue: 'green', title: 'tool call', sub: ['user de', 'runtime.context'] });
  f.path(`M${tool.right()[0]} ${tool.cy} H190 V${boxes[4].cy} H${boxes[4].x - 1}`, { style: 'call' });
  f.path(`M190 ${tool.cy} V${boxes[5].cy} H${boxes[5].x - 1}`, { style: 'call' });
  f.text(196, 410, `recall_notes para bob devolvió ${iso.bob_recall_results.join(' ')}, y para alice ${JSON.parse(iso.alice_recall_results[0]).length} nota`, { size: 11, serif: true, hue: 'ink-soft' });
});
