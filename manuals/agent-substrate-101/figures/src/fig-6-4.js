'use strict';

const fs = require('fs');
const path = require('path');
const { figure } = require('../../../_shared/figkit.js');

const results = fs.readFileSync(path.join(__dirname, '../../capture/lab/F-egress/envoy/20-results.txt'), 'utf8');
const issuers = [...results.matchAll(/^issuer=(.*)$/gm)].map(match => match[1]);
const minted = issuers[0];
const real = /CN=(.*)$/.exec(issuers[1])[1];

module.exports = figure('fig-6-4', {
  height: 262,
  title: 'Quién retiene la sesión TLS para cada tipo de regla',
  desc: `Dos columnas. A la izquierda, una regla https para example.com: el actor f-main retiene la sesión TLS 1 con atenet-egress, que presenta un certificado leaf de ${minted}, y atenet-egress retiene la sesión TLS 2 con example.com. A la derecha, una regla tlsPassthrough para example.org: el actor retiene una sesión TLS con example.org, atenet-egress solo lee el server name y reenvía los bytes, y el actor ve un certificado de ${real}.`,
}, f => {
  f.kicker(20, 18, 'Regla https: example.com');
  f.kicker(336, 18, 'Regla tlsPassthrough: example.org');
  f.rule(320, 8, 320, 254, { dash: 'dashed' });
  const left = [
    { hue: 'green', title: 'actor f-main', sub: 'confía en el bundle proyectado' },
    { hue: 'indigo', title: 'atenet-egress', sub: `leaf de ${minted}` },
    { hue: 'olive', title: 'example.com', sub: 'certificado público, lo revisa el gateway' },
  ];
  const right = [
    { hue: 'green', title: 'actor f-main', sub: 'usa su root store normal' },
    { hue: 'indigo', title: 'atenet-egress', sub: 'lee el server name, reenvía bytes', dash: 'dashed' },
    { hue: 'olive', title: 'example.org', sub: `issuer ${real}` },
  ];
  const labels = [['TLS session 1', 'TLS session 2'], ['una sesión TLS', 'la misma sesión']];
  [[left, 20], [right, 336]].forEach(([column, x], side) => {
    column.forEach((item, index) => {
      const y = 30 + index * 84;
      f.box({ x, y, w: 284, h: 48, ...item });
      if (index < column.length - 1) f.arrow([x + 100, y + 48], [x + 100, y + 83], { style: side === 0 ? 'call' : 'event', label: labels[side][index] });
    });
  });
});
