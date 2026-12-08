'use strict';

const { figure } = require('../../../_shared/figkit.js');

const LEFT = { x: 20, w: 300 };
const RIGHT = { x: 350, w: 270 };
const H = 46;
const ROWS = [30, 100, 170, 240, 310, 380, 450, 520, 590];
const MID = LEFT.x + LEFT.w / 2;

function stage(f, row, options) {
  return f.box({ x: LEFT.x, y: ROWS[row], w: LEFT.w, h: H, titleSize: 12, ...options });
}

function side(f, row, options) {
  return f.box({ x: RIGHT.x, y: ROWS[row], w: RIGHT.w, h: H, titleSize: 12, ...options });
}

function down(f, from, to, label) {
  f.arrow([MID, from.y + from.h], [MID, to - 1], { style: 'call', label });
}

function fail(f, row) {
  f.arrow([LEFT.x + LEFT.w, ROWS[row] + H / 2], [RIGHT.x - 1, ROWS[row] + H / 2], { style: 'fail' });
}

module.exports = figure('fig-server-parts', {
  height: 656,
  title: 'Las partes de un servidor, en el orden en que las encuentra una petición',
  desc: 'Una petición SendStreamingMessage entra al servidor del kit en Handler.jsonrpc o Handler.rest. Pasa por authenticate, que responde HTTP 401 con un token malo, check_version, que responde VersionNotSupportedError -32009, y el chequeo de capacidades en la tarjeta, que responde UnsupportedOperationError -32004. Luego Agent.send valida el mensaje y guarda una tarea en Agent.tasks como TASK_STATE_SUBMITTED. Agent.work ejecuta el comportamiento, la lógica del agente, en un hilo. Agent.apply escribe cada evento en el registro de la tarea y Agent.broadcast lo copia a cada cola de suscriptores, que Handler.pump escribe como frames data de SSE, y a Agent.deliver, que lo hace POST a cada URL de webhook.',
}, f => {
  f.kicker(LEFT.x, 18, 'la petición, de arriba a abajo');
  f.kicker(RIGHT.x, 18, 'qué retorna un chequeo que falla');

  f.beat(1);
  const request = stage(f, 0, { hue: 'violet', title: 'petición SendStreamingMessage', sub: 'POST /a2a/jsonrpc, A2A-Version: 1.0' });
  const handler = stage(f, 1, { hue: 'blue', title: 'Handler.jsonrpc, Handler.rest', sub: 'un método por binding, mismos chequeos' });
  down(f, request, ROWS[1]);

  f.beat(2);
  const auth = stage(f, 2, { hue: 'blue', title: 'authenticate', sub: 'bearer token, solo deployer' });
  down(f, handler, ROWS[2]);
  side(f, 2, { hue: 'rose', dash: 'dashed', title: 'HTTP 401', sub: 'WWW-Authenticate: Bearer' });
  fail(f, 2);

  f.beat(3);
  const version = stage(f, 3, { hue: 'blue', title: 'check_version', sub: 'A2A-Version debe ser 1.0' });
  down(f, auth, ROWS[3]);
  side(f, 3, { hue: 'rose', dash: 'dashed', title: 'VersionNotSupportedError', sub: '-32009, FAILED_PRECONDITION' });
  fail(f, 3);

  f.beat(4);
  const capability = stage(f, 4, { hue: 'blue', title: 'card["capabilities"]', sub: 'streaming, pushNotifications' });
  down(f, version, ROWS[4]);
  side(f, 4, { hue: 'rose', dash: 'dashed', title: 'UnsupportedOperationError', sub: '-32004, o -32003 para push' });
  fail(f, 4);

  f.beat(5);
  const send = stage(f, 5, { hue: 'blue', title: 'Agent.send', sub: 'validate_message, luego una tarea' });
  down(f, capability, ROWS[5]);
  const store = side(f, 5, { hue: 'teal', title: 'Agent.tasks', sub: ['registro de la tarea,', 'TASK_STATE_SUBMITTED'] });
  f.arrow([send.x + send.w, send.cy], [store.x - 1, store.cy], { style: 'write' });

  f.beat(6);
  const work = stage(f, 6, { hue: 'plum', title: 'Agent.work, behavior', sub: 'la lógica del agente, en su propio hilo' });
  down(f, send, ROWS[6], 'un hilo por petición');

  f.beat(7);
  const apply = stage(f, 7, { hue: 'indigo', title: 'Agent.apply, Agent.broadcast', sub: 'el registro, luego cada suscriptor' });
  down(f, work, ROWS[7], 'emite eventos');
  f.path(`M${apply.x + apply.w} ${apply.cy} H335 V${store.cy + 10} H${store.x - 1}`, { style: 'write' });
  f.text(346, apply.cy - 6, 'escribe la tarea', { size: 11, serif: true, hue: 'ink-soft', knock: true });

  f.beat(8);
  const pump = stage(f, 8, { hue: 'indigo', title: 'Handler.pump', sub: 'frames data: en cada stream SSE' });
  const deliver = side(f, 8, { hue: 'indigo', title: 'Agent.deliver', sub: 'POST a cada URL de webhook' });
  f.arrow([MID, apply.y + apply.h], [MID, pump.y - 1], { style: 'event', label: 'cada evento' });
  f.path(`M${apply.x + 250} ${apply.y + apply.h} V578 H${deliver.cx} V${deliver.y - 1}`, { style: 'event' });
  f.text(deliver.cx - 100, 574, 'cada evento', { size: 11.5, hue: 'indigo', knock: true });
});
