'use strict';

const { figure } = require('../../../_shared/figkit.js');

function record(f, x, y, w, h, title, lines, options = {}) {
  f.rect(x, y, w, h, { hue: options.hue || 'blue', dash: options.dash });
  f.text(x + 12, y + 20, title, { size: 12, weight: 700 });
  lines.forEach((line, index) => f.text(x + 12, y + 36 + index * 15, line, { size: 11 }));
  return { x, y, w, h };
}

module.exports = figure('fig-card-signature', {
  height: 450,
  title: 'Firmar y verificar la tarjeta de deployer',
  desc: 'Mitad superior, firmar, en tres pasos: la tarjeta de deployer sin su campo signatures se canonicaliza con RFC 8785 en un payload de 959 bytes. El header protegido {"alg":"HS256","typ":"JOSE","kid":"deployer-key-1"} y el payload se codifican cada uno en base64url y se unen con un punto en un input de firma de 1,348 caracteres, que HMAC-SHA256 firma para dar signatures[0] con protected eyJhbGci y signature yPk834ji. Mitad inferior, verificar, en cuatro pasos: la tarjeta publicada reconstruye el mismo payload y su firma coincide, así que la verificación retorna True. Una copia editada cuya description dice "Deploys a tagged build to production." reconstruye un payload distinto, y la verificación retorna False.',
}, f => {
  f.kicker(20, 18, 'firmar');
  f.kicker(20, 300, 'verificar');
  const card = f.box({ x: 20, y: 30, w: 170, h: 58, hue: 'blue', title: 'tarjeta de deployer', titleSize: 12, sub: ['11 miembros,', 'más signatures'] });

  f.beat(1);
  const payload = f.box({ x: 280, y: 30, w: 340, h: 58, hue: 'blue', title: 'payload canónico, RFC 8785', titleSize: 12, sub: ['claves ordenadas, sin espacios, sin signatures', '959 bytes, de capabilities a version'] });
  f.arrow([card.x + card.w, 59], [payload.x - 1, 59], { style: 'call', label: 'canonicalizar', labelSize: 11, note: 'reglas 1 a 3' });

  f.beat(2);
  const header = record(f, 20, 118, 230, 58, 'header protegido', ['{"alg":"HS256","typ":"JOSE",', '"kid":"deployer-key-1"}']);
  const input = f.box({ x: 330, y: 118, w: 290, h: 58, hue: 'blue', title: 'input de firma JWS', titleSize: 12, sub: ["BASE64URL(header) '.' BASE64URL(payload)", '1,348 caracteres en una línea'] });
  f.arrow([header.x + header.w, 147], [input.x - 1, 147], { style: 'call', label: 'base64url', labelSize: 11 });
  f.arrow([475, payload.y + payload.h], [475, input.y - 1], { style: 'call', label: 'base64url', labelSize: 11 });

  f.beat(3);
  const signature = record(f, 330, 206, 290, 58, 'signatures[0]', ['protected "eyJhbGci"', 'signature "yPk834ji"']);
  f.arrow([475, input.y + input.h], [475, signature.y - 1], { style: 'call', label: 'HMAC-SHA256', labelSize: 11 });
  f.text(467, 194, 'HS256, clave deployer-key-1', { size: 11, serif: true, hue: 'ink-soft', anchor: 'end' });
  f.box({ x: 20, y: 206, w: 280, h: 58, hue: 'grey', dash: 'dashed', sub: ['el kit: HS256, una clave compartida', 'tarjetas reales: ES256 o RS256, con', 'una clave pública en un JWKS en jku'] });

  f.beat(4);
  const published = f.box({ x: 20, y: 312, w: 210, h: 46, hue: 'blue', title: 'tarjeta publicada', titleSize: 12, sub: 'description como se firmó' });
  const same = record(f, 290, 312, 160, 46, 'recalcular', ['"yPk834ji"']);
  f.arrow([published.x + published.w, 335], [same.x - 1, 335], { style: 'call', label: 'reconstruir', labelSize: 11 });

  f.beat(5);
  const ok = f.box({ x: 510, y: 312, w: 110, h: 46, hue: 'blue', title: 'True', titleSize: 12, sub: 'paso 5' });
  f.arrow([same.x + same.w, 335], [ok.x - 1, 335], { style: 'call', label: 'coincide', labelSize: 11 });

  f.beat(6);
  const edited = f.box({ x: 20, y: 380, w: 210, h: 58, hue: 'blue', dash: 'dashed', title: 'copia editada', titleSize: 12, sub: ['"Deploys a tagged build', 'to production."'] });
  const other = record(f, 290, 380, 160, 58, 'recalcular', ['nuevo payload,', 'otro valor']);
  f.arrow([edited.x + edited.w, 409], [other.x - 1, 409], { style: 'call', label: 'reconstruir', labelSize: 11 });

  f.beat(7);
  const bad = f.box({ x: 510, y: 380, w: 110, h: 58, hue: 'rose', title: 'False', titleSize: 12, sub: 'paso 6' });
  f.arrow([other.x + other.w, 409], [bad.x - 1, 409], { style: 'fail', label: 'difiere', labelSize: 11 });
});
