'use strict';

const { figure } = require('../../../_shared/figkit.js');

const lanes = [
  { title: 'operador', sub: 'tu shell', hue: 'grey' },
  { title: 'docker-agent', sub: 'v1.149.0', hue: 'violet' },
  { title: 'dirs .m101', sub: 'en el ws', hue: 'teal' },
  { title: 'sbx', sub: 'y sandboxd', hue: 'blue' },
  { title: 'sandbox VM', sub: 'el guest', hue: 'blue' },
  { title: 'proxy :3128', sub: 'en el host', hue: 'indigo' },
  { title: 'Model Runner', sub: ':12434', hue: 'plum' },
];
const cx = index => 52 + index * 89;

const rows = [
  [0, 1, 'call', 'sandbox allow', 'localhost:12434'],
  [1, 2, 'write', '+ localhost:12434', 'allowlist persistente'],
  [0, 1, 'call', 'run --sandbox --exec', 'files-sandbox.yaml', 100],
  [1, 2, 'write', 'sandbox-kits/<hash>', 'el auto-kit'],
  [1, 3, 'call', 'create docker-agent-<hash>', 'docker-agent-sbx-templates:latest'],
  [3, 4, 'state', 'created, running', 'cpu 10, memory 32 GiB'],
  [1, 5, 'write', 'allow models.dev', 'y localhost:12434'],
  [4, 2, 'fail', 'readonly database (1032)', 'creando el session store'],
  [0, 4, 'call', 'sbx exec docker-agent run', 'data dirs en /tmp/m101'],
  [4, 5, 'model', 'host.docker.internal:12434', 'vía HTTP_PROXY'],
  [5, 6, 'model', 'localhost:12434', 'la regla allow de la sandbox'],
  [6, 4, 'event', 'chat.completion.chunk', 'la respuesta en streaming'],
  [4, 0, 'reply', 'README.md con 1 línea', 'exit 0'],
  [0, 3, 'call', 'sbx rm --force', null],
  [3, 4, 'state', 'removed', null],
];

module.exports = figure('fig-1-3', {
  height: 716,
  title: 'Ejecución de docker-agent run --sandbox, paso a paso',
  desc: 'Siete líneas de vida: el operador, docker-agent v1.149.0 en el host, los directorios de estado .m101 en el espacio de trabajo, sbx con sandboxd, la máquina virtual aislada, el proxy del host en el puerto 3128 y Docker Model Runner en el puerto 12434. Quince filas: sandbox allow escribe localhost:12434 en la lista persistente de destinos permitidos; run --sandbox --exec prepara el kit sandbox-kits/<hash>, pide a sbx crear docker-agent-<hash> desde docker-agent-sbx-templates:latest, la sandbox queda running con 10 CPUs y 32 GiB, y docker-agent permite models.dev y localhost:12434 en el proxy. Dentro de la VM el almacén de sesiones falla con readonly database (1032). Un sbx exec ejecuta entonces docker-agent adentro con sus datos en /tmp/m101; su llamada al modelo va a host.docker.internal:12434 a través del proxy, que la reenvía a localhost:12434; la respuesta llega en forma de eventos chat.completion.chunk y el operador lee README.md con 1 línea. sbx rm --force elimina la sandbox.',
}, f => {
  lanes.forEach((lane, index) => {
    f.box({ x: cx(index), y: 8, w: 86, h: 40, hue: lane.hue, title: lane.title, sub: lane.sub, titleSize: 11, anchor: 'middle', pad: 3 });
    f.lifeline(cx(index), 48, 708);
  });
  rows.forEach(([from, to, style, label, note, labelX], index) => {
    const y = 80 + index * 42;
    f.beat(index + 1);
    f.step(16, y, index + 1, { hue: style === 'fail' ? 'rose' : undefined });
    const x1 = cx(from);
    const x2 = cx(to);
    f.arrow([x1, y], [x2 + (x2 > x1 ? -1 : 1), y], { style, label, note: note || undefined, labelX });
  });
});
