'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const runs = load(path.join(__dirname, '../../capture/lab/summary/node-loss-x86.json'));
const one = value => value.toFixed(1);
const two = value => value.toFixed(2);
const byCase = key => runs.cases.find(item => item.case === key);
const back = key => runs.node_return.runs.find(item => item.case === key);
const down = runs.detection.workers_unavailable_t;
const rescue = runs.tag_rescue;
const quiet = byCase('a');
const pending = byCase('c-return');
const pendingOk = pending.served.find(item => item.event === 'w1-request-without-revert');
const pendingReverted = pending.served.find(item => item.event === 'v3-request-after-revert');
const crashed = back('b');
const running = back('d');
const last = runs.second_revert[runs.second_revert.length - 1];
const lastOk = byCase('a2').served[0];
const failed = runs.second_revert.filter(item => !item.ok).length;
const stuck = runs.node_return.runs.filter(item => item.actor_state_at_end === 'ACTOR_STATE_REVERTING');
const stuckFrom = Math.floor(Math.min(...stuck.map(item => item.watched_seconds)) / 10) * 10;

const rows = [
  {
    hue: 'teal',
    state: ['cualquier estado, con tag', 'hecho antes del stop'],
    act: 'create actor --tag',
    how: ['actor nuevo desde el tag,', 'luego manda requests a él'],
    result: `200 tras ${one(rescue[0].seconds_after_create)} s`,
    cost: [`${rescue.length} de ${rescue.length} rescates, en el`, 'otro node. Nombre de actor nuevo'],
  },
  {
    hue: 'amber',
    state: ['SUSPENDED, --mode sync,', 'sin request desde el stop'],
    act: 'espera, luego un revert',
    how: ['para workers UNAVAILABLE,', `${Math.round(down.min)} a ${Math.round(down.max)} s tras el stop`],
    result: `revert ${one(quiet.commands.runs[0].seconds)} s, 200 en ${two(quiet.served[0].seconds)} s`,
    cost: ['en el otro node', 'nada perdido'],
  },
  {
    hue: 'amber',
    state: ['SUSPENDED en el modo', 'default, snapshot PENDING'],
    act: 'no mandes comando',
    how: ['espera el node, luego', 'manda solo la request'],
    result: `200 en ${two(pendingOk.seconds)} s`,
    cost: [`${Math.round(pendingOk.t - pending.node_start_t)} s tras el start del node.`, `Un revert primero pierde ${pendingOk.count - 1 - (pendingReverted.count - 1)} calls`],
  },
  {
    hue: 'rose',
    state: ['recibió request: RESUMING,', 'luego CRASHED. O RUNNING'],
    act: 'sin revert, sin delete',
    how: ['espera el node, luego', 'un revert'],
    result: `revert ${one(crashed.revert_after_return[0].seconds)} s, 200 en ${two(crashed.served_after_return[0].seconds)} s`,
    cost: [`RUNNING: 200 en ${two(running.served_after_return[0].seconds)} s, trabajo`, 'desde que el snapshot se perdió'],
  },
  {
    hue: 'rose',
    dash: 'dashed',
    state: ['REVERTING o DELETING,', 'de un comando anterior'],
    act: 'espera el node',
    how: [`${failed} de ${failed} reverts fallaron.`, 'atelet de vuelta: revert'],
    result: `revert ${one(last.seconds)} s, 200 en ${two(lastOk.seconds)} s`,
    cost: ['en 1 run. En 4 runs: aún', `REVERTING ${stuckFrom} s tras el return`],
  },
];

module.exports = figure('fig-8-2d', {
  height: 498,
  title: 'Un node detenido: qué hacer con un actor',
  desc: `Una figura de decisión con cinco filas, a partir de las runs de node-stop en un cluster con dos worker nodes. Fila uno: con un tag hecho antes del stop, un actor nuevo desde el tag sirvió su primera petición ${one(rescue[0].seconds_after_create)} segundos tras el comando create, en ${rescue.length} de ${rescue.length} rescates. Fila dos: un actor suspendido con mode sync que no recibió ninguna request puede revertirse tras mostrar los workers UNAVAILABLE, ${Math.round(down.min)} a ${Math.round(down.max)} segundos tras el stop, y el revert tomó ${one(quiet.commands.runs[0].seconds)} segundos. Fila tres: un actor suspendido en el modo default con un snapshot pendiente no necesita comando y sirvió una petición ${Math.round(pendingOk.t - pending.node_start_t)} segundos tras el start del node. Fila cuatro: un actor que recibió una request o estaba en running necesita el node de vuelta y luego un revert. Fila cinco: un actor dejado en REVERTING o DELETING por un comando durante el outage se queda ahí hasta que el node regresa.`,
}, f => {
  f.kicker(20, 18, 'El actor en el stop');
  f.kicker(212, 18, 'Qué hacer');
  f.kicker(404, 18, 'Qué medimos');
  rows.forEach((row, index) => {
    const y = 28 + index * 90;
    const state = f.box({ x: 20, y, w: 178, h: 72, hue: row.hue, dash: row.dash, align: 'left', pad: 9, sub: row.state });
    const act = f.box({ x: 212, y, w: 178, h: 72, hue: index === 0 ? 'teal' : 'grey', align: 'left', pad: 9, title: row.act, titleSize: 11.5, sub: row.how });
    const result = f.box({ x: 404, y, w: 216, h: 72, hue: index === 4 ? 'rose' : 'green', align: 'left', pad: 8, title: row.result, titleSize: 11, sub: row.cost });
    f.arrow(state.right(), [act.x - 1, state.cy], { style: 'call' });
    f.arrow(act.right(), [result.x - 1, act.cy], { style: index === 4 ? 'fail' : 'state' });
  });
  f.text(20, 484, 'Una run por caso en dos worker nodes, dataplane Envoy, temporizadores por defecto.', { size: 11, serif: true, hue: 'ink-soft' });
});
