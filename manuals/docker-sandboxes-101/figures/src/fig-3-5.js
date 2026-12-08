'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-3-5', {
  height: 300,
  title: 'Un allow de host y una regla HTTP del kit en api.github.com',
  desc: 'Dos columnas. A la izquierda, el grupo default-code-and-containers del preset balanced permite github.com:443 y todos sus subdominios, así que un POST a api.github.com /repos/o/r/issues con datos en el body queda permitido, porque una regla de host solo lee host y puerto. A la derecha, una entrada deny de network-policy@2 con hosts api.github.com y methods DELETE bloquea DELETE /repos/o/r mientras el mismo POST sigue pasando, porque deny solo gana donde el método matchea.',
}, f => {
  f.kicker(20, 18, 'A · allow de host, preset balanced');
  f.kicker(336, 18, 'B · regla HTTP del kit');
  f.rule(320, 8, 320, 292, { dash: 'dashed' });
  const left = [
    { hue: 'teal', title: 'default-code-and-containers', sub: ['github.com:443 · **.github.com:443', 'allow · net:connect:tcp'] },
    { hue: 'indigo', title: 'POST api.github.com /repos/o/r/issues', sub: 'body: tus datos', titleSize: 11.5 },
    { hue: 'indigo', title: 'allowed: cualquier método, path', sub: 'una regla de host solo lee host y puerto' },
  ];
  const right = [
    { hue: 'teal', title: 'entrada runtime.deny', sub: ['hosts: [api.github.com]', 'methods: [DELETE]'] },
    { hue: 'rose', title: 'DELETE api.github.com /repos/o/r', sub: 'bloqueado por la regla HTTP', titleSize: 11.5 },
    { hue: 'indigo', title: 'POST /repos/o/r/issues sigue pasando', sub: 'deny solo gana donde matchea', titleSize: 11.5 },
  ];
  [[left, 20], [right, 336]].forEach(([column, x]) => {
    column.forEach((item, index) => {
      const y = 30 + index * 90;
      f.box({ x, y, w: 284, h: 60, ...item });
      if (index < column.length - 1) f.arrow([x + 142, y + 60], [x + 142, y + 89], { style: index === 0 ? 'call' : (item.hue === 'rose' ? 'fail' : 'state') });
    });
  });
});
