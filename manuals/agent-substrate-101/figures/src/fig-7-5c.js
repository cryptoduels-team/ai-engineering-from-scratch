'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const data = load(path.join(__dirname, '../../capture/lab/summary/agent-executor-followups-x86.json'));
const one = value => value.toFixed(1);
const two = value => value.toFixed(2);
const pending = data.worker_loss.snapshot_pending;
const durable = data.worker_loss.snapshot_durable;
const short = state => state.replace('SNAPSHOT_STORAGE_STATE_', '');

const rows = [
  {
    run: pending,
    hue: 'rose',
    wait: [`${one(pending.suspend_to_loss_seconds)} s antes,`, 'aún en el worker'],
    result: 'ambos perdidos',
    cost: ['también el archivo', 'que guardó suspend'],
  },
  {
    run: durable,
    hue: 'green',
    wait: [`${Math.round(durable.suspend_to_loss_seconds)} s antes,`, `subido tras ${Math.round(durable.durable_snapshot_completed_after_seconds)} s`],
    result: 'archivo: ok',
    cost: ['un archivo escrito', 'tras perderse'],
  },
];

module.exports = figure('fig-7-5c', {
  height: 232,
  title: 'Se borra un worker pod bajo un task de Agent Executor en running',
  desc: `Dos runs, una fila cada una. En ambas, un task escribió un archivo, fue suspendido y reanudado, escribió un segundo archivo, y luego perdió su worker pod. En la primera run el suspend fue ${one(pending.suspend_to_loss_seconds)} segundos antes de la pérdida y el snapshot aún estaba ${short(pending.durable_snapshot_at_loss)}: tras ax resume task, que tomó ${two(pending.ax_resume_seconds)} segundos, ambos archivos se fueron. En la segunda run el suspend fue ${Math.round(durable.suspend_to_loss_seconds)} segundos antes de la pérdida y el snapshot estaba ${short(durable.durable_snapshot_at_loss)} en el object store: ax resume task tomó ${two(durable.ax_resume_seconds)} segundos, el primer archivo se conservó, y el segundo se fue. En ambas runs el task mostró la fase ${pending.phase_after_loss} hasta el resume, y no se necesitó ningún comando revert.`,
}, f => {
  f.kicker(20, 18, 'Último suspend');
  f.kicker(184, 18, 'Worker pod borrado');
  f.kicker(348, 18, 'ax resume task');
  f.kicker(492, 18, 'En /workspace');
  rows.forEach((row, index) => {
    const y = 28 + index * 90;
    const run = row.run;
    const wait = f.box({ x: 20, y, w: 150, h: 72, hue: 'amber', align: 'left', pad: 8, title: short(run.durable_snapshot_at_loss), titleSize: 11.5, sub: row.wait });
    const loss = f.box({ x: 184, y, w: 150, h: 72, hue: 'rose', align: 'left', pad: 8, title: `CRASHED en ${one(run.crashed_seen_after_seconds)} s`, titleSize: 11.5, sub: [`Phase: ${run.phase_after_loss} por`, `${Math.round(run.watched_with_no_command_seconds)} s sin comando`] });
    const resume = f.box({ x: 348, y, w: 130, h: 72, hue: 'blue', align: 'left', pad: 8, title: `RUNNING, ${two(run.ax_resume_seconds)} s`, titleSize: 11.5, sub: ['en otro worker,', 'sin revert tuyo'] });
    const result = f.box({ x: 492, y, w: 128, h: 72, hue: row.hue, align: 'left', pad: 8, title: row.result, titleSize: 11.5, sub: row.cost });
    f.arrow(wait.right(), [loss.x - 1, wait.cy], { style: 'state' });
    f.arrow(loss.right(), [resume.x - 1, loss.cy], { style: 'call' });
    f.arrow(resume.right(), [result.x - 1, resume.cy], { style: index ? 'state' : 'fail' });
  });
  f.text(20, 218, 'Una run por fila, en un node kind con un pool de 2 workers. Cada task corrió sleep infinity.', { size: 11, serif: true, hue: 'ink-soft' });
});
