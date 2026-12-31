'use strict';

const { figure } = require('../../../_shared/figkit.js');

const rows = [
  ['fila de checkpoint con clase', ['una fila de SqliteSaver editada,', 'leída con get_state'], 'default: get_state construyó la clase', 'LANGGRAPH_STRICT_MSGPACK=true: crudos'],
  ['un user id de *', ['un prefijo de store construido', 'desde ese id'], 'list_namespaces listó a todos los users', 'search con el mismo prefijo: solo un user'],
  ['una edición cambia la tool', ['send_email editado en', 'una call de delete_file'], 'batched: delete_file corrió en 3 de 3', 'per_call: ValidationError, nada corrió'],
  ['agent en un trace local', ['tracing_context con', 'enabled="local"'], 'requests a api.smith.langchain.com', 'enabled=False: ninguna run enviada'],
];

module.exports = figure('fig-8-4', {
  height: 452,
  title: 'Dónde la entrada cruza al código, por defecto y con el setting',
  desc: 'Cuatro filas, cada una va de una entrada a la izquierda a dos resultados a la derecha: el resultado por defecto en rosa y el resultado con un ajuste en violeta. Una fila de checkpoint de SqliteSaver editada que nombra una clase hace que get_state construya la clase, y LANGGRAPH_STRICT_MSGPACK=true devuelve los campos crudos. Un user id de asterisco hace que list_namespaces liste a todos los usuarios, mientras que search con el mismo prefijo devuelve solo un usuario. Una revisión batched deja que una edición de send_email en delete_file corra delete_file, y la revisión por llamada lanza ValidationError. Un agente dentro de tracing_context con enabled local envía peticiones a api.smith.langchain.com, y enabled False no envía ninguna ejecución, solo un GET /info.',
}, f => {
  f.kicker(20, 22, 'la entrada');
  f.kicker(300, 22, 'por defecto, luego el cambio');
  rows.forEach(([title, sub, bad, good], i) => {
    const y = 34 + i * 96;
    const input = f.box({ x: 20, y, w: 252, h: 76, hue: 'grey', title, sub, align: 'left' });
    const worse = f.box({ x: 300, y, w: 320, h: 34, hue: 'rose', title: bad, align: 'left', titleSize: 11.5 });
    const better = f.box({ x: 300, y: y + 42, w: 320, h: 34, hue: 'violet', title: good, align: 'left', titleSize: 11.5 });
    f.path(`M${input.x + input.w} ${worse.cy} H${worse.x - 1}`, { style: 'fail' });
    f.path(`M${input.x + input.w} ${better.cy} H${better.x - 1}`, { style: 'call' });
  });
  f.text(20, 428, 'Rosa: el resultado por defecto. Violeta: el resultado después del cambio.', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 444, 'Cada resultado es una ejecución grabada en el Mac o en el guest servidor x86, o una captura del kit.', { size: 11, serif: true, hue: 'ink-soft' });
});
