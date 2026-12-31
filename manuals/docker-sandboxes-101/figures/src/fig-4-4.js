'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

const plan = [
  ['+', 'kits: source $CAPTURE/fixtures/kits/hello-mixin'],
  [' ', 'workspace: $CAPTURE/fixtures/env (no registrado como aplicado,'],
  [' ', 'requiere tu aprobación'],
  ['+', 'env: GREETING: hello'],
  ['+', 'sandbox: name m101-env, agent shell'],
  ['+', 'ports: sandbox 8080, protocol tcp4, host 18083'],
  ['+', 'lifecycle: initialize: command echo init, workdir $CAPTURE/fixtures/env'],
  [' ', 'Plan: + 5 para añadir, ~ 0 para cambiar, - 0 para destruir.'],
  [' ', 'ejecuta comandos en esta máquina, fuera de la sandbox, con tus propios privilegios'],
];

module.exports = figure('fig-4-4', {
  height: 600,
  title: 'Un archivo de entorno pasa a plan, aprobación y registro de estado',
  desc: 'Arriba: el sbxenv.yaml capturado con sus claves agent, workspace, args, kits, env, lifecycle y ports. Una flecha de sbx env plan lleva al plan que imprimió, ocho filas con un signo más en el margen por cada adición, la fila de workspace que necesita aprobación, la línea de totales y la advertencia de que los comandos del host corren fuera de la sandbox. Abajo, dos ramas. Izquierda: la aprobación sobre sbx env create escribe el registro de estado bajo el directorio de estado de sbx, y un plan posterior imprime solo las filas que cambiaron. Derecha: el mismo plan con el arg de entorno greeting puesto en servus sigue imprimiendo cada fila como adición porque nada fue aplicado.',
}, f => {
  f.kicker(20, 18, 'el archivo (sbxenv.yaml)');
  const file = f.box({ x: 20, y: 26, w: 600, h: 80, hue: 'green', title: 'sbxenv.yaml', sub: ['schemaVersion 1, name m101-env, agent shell, workspace ., args greeting (default hello),', 'kits ../kits/hello-mixin, env GREETING: ${{ env.args.greeting }},', 'lifecycle initialize echo init, ports sandbox 8080 host 18083'], align: 'left' });
  f.arrow([file.cx, 106], [file.cx, 137], { style: 'call', label: 'sbx env plan ./fixtures/env' });

  f.rect(20, 138, 600, 244, { fill: color('teal-fill'), stroke: color('teal-ink') });
  f.text(32, 158, 'ENVIRONMENT PLAN m101-env (14-env-plan.txt)', { size: 12, weight: 700, hue: 'teal' });
  plan.forEach(([sign, text], index) => {
    const y = 166 + index * 22;
    f.rect(32, y, 576, 20, { fill: color('paper'), stroke: color('panel-edge') });
    if (sign !== ' ') f.text(40, y + 14, sign, { size: 11, weight: 700, hue: 'teal' });
    f.text(54, y + 14, text, { size: 11 });
  });
  f.text(32, 372, 'símbolos del margen: + añadir, ~ cambiar, - destruir, > ejecutar, ! olvidar (help-sbx sbx env)', { size: 11, serif: true, hue: 'ink-soft' });

  f.kicker(60, 414, 'tras la aprobación (no capturado)');
  f.kicker(380, 414, 'un argumento cambiado (capturado)');
  f.box({ x: 20, y: 428, w: 280, h: 48, hue: 'grey', title: 'respondes y en sbx env create', sub: 'los comandos del host preguntan siempre', titleSize: 12, pad: 8 });
  const state = f.box({ x: 20, y: 496, w: 280, h: 48, hue: 'teal', title: 'registro de estado, por entorno', sub: 'en el dir de estado de sbx, no en el archivo', titleSize: 12, pad: 8 });
  f.box({ x: 20, y: 550, w: 280, h: 48, hue: 'teal', dash: 'dashed', title: 'un plan posterior muestra el cambio', sub: '~ GREETING: hello -> servus, nada más', titleSize: 12, pad: 8 });
  f.arrow([40, 378], [40, 425], { style: 'call', label: 'sbx env create' });
  f.arrow([40, 476], [40, 495], { style: 'write', label: 'registra el plan' });
  f.path(`M${state.cx} 544 V549`, { style: 'state', head: false });
  f.box({ x: 340, y: 428, w: 280, h: 48, hue: 'blue', title: 'sbx env plan --env-arg greeting=servus', sub: 'el arg reemplaza el default hello', titleSize: 11.5, pad: 8 });
  f.box({ x: 340, y: 496, w: 280, h: 48, hue: 'teal', title: '+ env: GREETING: servus', sub: 'sigue + 5 para añadir: nada se aplicó', titleSize: 12, pad: 8 });
  f.arrow([360, 378], [360, 425], { style: 'call', label: 'un argumento' });
  f.arrow([360, 476], [360, 495], { style: 'reply', packet: false });
});
