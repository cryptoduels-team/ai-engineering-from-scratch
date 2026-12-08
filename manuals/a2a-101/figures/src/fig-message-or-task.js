'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-message-or-task', {
  height: 396,
  title: 'Un método, dos formas de resultado',
  desc: 'El planner envía SendMessage a code-reviewer y la lógica del agente decide la forma. Una pregunta sin un part text/x-diff recibe result.message, el mensaje 3b4b1206 en el contexto dc423c62, y el cliente solo puede leer sus parts y enviar un nuevo mensaje en ese contexto. Un diff recibe result.task, la tarea e5c95b09 en el contexto 49c5a238 en estado TASK_STATE_INPUT_REQUIRED, y el cliente puede responder con ese taskId o seguir la tarea con GetTask, SubscribeToTask o CancelTask.',
}, f => {
  const send = f.box({ x: 170, y: 14, w: 300, h: 44, hue: 'violet', title: 'SendMessage', sub: 'de planner a code-reviewer, un método' });

  f.beat(1);
  const decide = f.box({ x: 150, y: 86, w: 340, h: 54, hue: 'plum', title: 'code-reviewer decide', sub: ['una pregunta sin part text/x-diff: un mensaje', 'cualquier otra cosa: una tarea'] });
  f.arrow(send.bottom(), [send.cx, decide.y - 1], { style: 'call' });

  f.beat(2);
  const message = f.box({ x: 20, y: 192, w: 280, h: 58, hue: 'blue', title: 'result.message', sub: ['messageId 3b4b1206', 'contextId dc423c62, sin id de tarea'] });
  f.path(`M250 ${decide.y + decide.h} V164 H${message.cx} V${message.y - 1}`, { style: 'reply' });
  f.text(message.cx, 158, 'una pregunta (02)', { size: 11, serif: true, hue: 'ink-soft', anchor: 'middle' });

  f.beat(3);
  const task = f.box({ x: 340, y: 192, w: 280, h: 58, hue: 'amber', title: 'result.task', sub: ['id e5c95b09, contextId 49c5a238', 'TASK_STATE_INPUT_REQUIRED'] });
  f.path(`M390 ${decide.y + decide.h} V164 H${task.cx} V${task.y - 1}`, { style: 'reply' });
  f.text(task.cx, 158, 'un diff (06)', { size: 11, serif: true, hue: 'ink-soft', anchor: 'middle' });

  f.beat(4);
  f.kicker(176, 280, 'Lo que el cliente puede hacer después');
  const reuse = f.box({ x: 20, y: 290, w: 280, h: 46, hue: 'violet', title: 'un nuevo SendMessage', sub: 'con contextId dc423c62 para continuar' });
  f.arrow(message.bottom(), [message.cx, reuse.y - 1], { style: 'call' });
  f.text(20, 362, 'Nada que hacer poll, cancelar o suscribir.', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 378, 'El mensaje es toda la respuesta.', { size: 11, serif: true, hue: 'ink-soft' });

  f.beat(5);
  const act = f.box({ x: 340, y: 290, w: 280, h: 82, hue: 'violet', title: 'actuar sobre la tarea e5c95b09', sub: ['SendMessage con su taskId responde', 'GetTask y SubscribeToTask la siguen', 'CancelTask pide detenerla'] });
  f.arrow(task.bottom(), [task.cx, act.y - 1], { style: 'call' });
});
