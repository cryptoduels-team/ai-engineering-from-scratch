'use strict';

const { figure } = require('../../../_shared/figkit.js');

const rows = [
  {
    left: { hue: 'plum', title: 'Task', sub: 'una fila en su propia base de datos' },
    right: { hue: 'green', title: 'Actor y ActorTemplate', sub: 'mismo nombre, snapshot files-only' },
    label: 'uno a uno',
    style: 'call',
  },
  {
    left: { hue: 'plum', title: 'Workspace', sub: 'archivos inline y repos Git' },
    right: { hue: 'violet', title: 'ax-task-runner, PID 1', sub: 'escribe archivos, luego clona' },
    label: 'en cada arranque',
    style: 'call',
  },
  {
    left: { hue: 'plum', title: 'Gateway', sub: 'almacenado, 1 egress rule' },
    right: { hue: 'grey', title: 'sin EgressPolicy', sub: 'spec.gateway: Unimplemented' },
    label: 'rechazado',
    style: 'fail',
  },
  {
    left: { hue: 'plum', title: 'Model', sub: 'almacenado, no se revisa el Secret' },
    right: { hue: 'grey', title: 'nada en Substrate', sub: 'ningún campo de task nombra un Model' },
    label: 'no usado',
    style: 'fail',
  },
  {
    left: { hue: 'olive', title: 'ax resume, ax suspend', sub: 'los comandos que mandas' },
    right: { hue: 'blue', title: 'ResumeActor, SuspendActor', sub: '600 s idle: aún RUNNING' },
    label: 'tu llamada',
    style: 'call',
  },
  {
    left: { hue: 'grey', title: 'sin worker selector', sub: 'el template no nombra un pool' },
    right: { hue: 'violet', title: 'un WorkerPool de otro team', sub: 'cada task corrió fuera del pool' },
    label: 'cualquier pool',
    style: 'fail',
  },
];

module.exports = figure('fig-7-5', {
  height: 472,
  title: 'En qué se convirtió cada objeto de Agent Executor en Agent Substrate en nuestra run',
  desc: 'Seis filas mapean Agent Executor a Agent Substrate, como se registró en nuestra run de un commit sobre Substrate v1.0.0. Un Task es una fila en la base de datos de Agent Executor y se convirtió en un actor y un template con el mismo nombre, un snapshot files-only, y un golden snapshot. Un Workspace se preparaba dentro de la sandbox por el task runner en cada arranque. Un Gateway se almacenaba, pero un task que lo nombraba era rechazado con Unimplemented, así que no existía ninguna egress policy. Un Model se almacenaba sin revisar su Secret, y ningún campo de un task nombra un Model, así que ninguna key llegó a un task. Los comandos resume y suspend se convirtieron en las dos llamadas de Substrate, y un task sin request quedó RUNNING por 600 segundos. El template no nombraba ningún pool, y cada task corrió en un WorkerPool de otro namespace.',
}, f => {
  f.kicker(20, 22, 'Agent Executor');
  f.kicker(380, 22, 'Agent Substrate');
  rows.forEach((row, index) => {
    const y = 34 + index * 72;
    const left = f.box({ x: 20, y, w: 240, h: 48, titleSize: 12, ...row.left });
    const right = f.box({ x: 380, y, w: 240, h: 48, titleSize: 12, ...row.right });
    f.arrow(left.right(), [right.x - 1, left.cy], { style: row.style, label: row.label });
  });
});
