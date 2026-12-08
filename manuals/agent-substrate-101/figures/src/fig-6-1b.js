'use strict';

const fs = require('fs');
const path = require('path');
const { figure } = require('../../../_shared/figkit.js');

const lab = path.join(__dirname, '../../capture/lab/G-dataplane');
function probes(dataplane) {
  const text = fs.readFileSync(path.join(lab, dataplane, 'ingress-auth/51-rightid-results.txt'), 'utf8');
  const out = {};
  for (const match of text.matchAll(/### \d+-rightid-([a-z0-9-]+)\n[\s\S]*?code=(\d+) t=([0-9.]+)/g)) out[match[1]] = { code: match[2], s: Number(match[3]).toFixed(3) };
  return out;
}
const envoy = probes('envoy');
const agw = probes('agentgateway');
const served = p => [`200 en ${p['https-443'].s} s`, `${p['connect-8444'].s} s a través de 8444`, 'green'];
const missing = (p, key, body) => [`${p[key].code} in ${p[key].s} s`, body, 'rose'];

const groups = [
  {
    name: 'Rechazado en la capa TLS: sin status HTTP',
    rows: [
      { caller: ['sin certificado de cliente', 'un pod sin certificado'], envoy: ['conexión cortada', 'curl: Broken pipe', 'rose'], agw: ['alerta TLS', 'certificate required', 'rose'] },
      { caller: ['identidad no en la lista', 'ns/probe/sa/default'], envoy: ['alerta TLS', 'certificate unknown', 'rose'], agw: ['conexión reset', 'reset by peer, sin alerta', 'rose'] },
    ],
  },
  {
    name: 'Identidad permitida atenet-client: una respuesta HTTP',
    rows: [
      { caller: ['actor my-counter-1', 'ACTOR_STATE_RUNNING'], envoy: served(envoy), agw: served(agw) },
      { caller: ['actor does-not-exist', 'no such actor in the atespace'], envoy: missing(envoy, 'unknown-actor', 'body: actor not found'), agw: missing(agw, 'unknown-actor', 'body: ingress failed') },
      { caller: ['sin routing header', 'ate-target-actor está ausente'], envoy: missing(envoy, 'no-header', 'body: invalid actor reference'), agw: missing(agw, 'no-header', 'body: ingress failed') },
    ],
  },
];

module.exports = figure('fig-6-1b', {
  height: 358,
  title: 'Qué ve un llamador de atenet-router en cada dataplane',
  desc: `Cinco filas en dos grupos, con el resultado en el dataplane Envoy y en el dataplane agentgateway. En el primer grupo el router rechaza al caller en la capa TLS y el caller no recibe status HTTP: sin certificado de cliente, Envoy corta la conexión y agentgateway manda la alerta certificate required. Con una identidad que no está en la lista, Envoy manda la alerta certificate unknown y agentgateway resetea la conexión. En el segundo grupo el caller tiene la identidad permitida atenet-client y recibe una respuesta HTTP: 200 de my-counter-1 en ${envoy['https-443'].s} segundos en Envoy y ${agw['https-443'].s} segundos en agentgateway, 404 para un actor que no existe, y 404 para una petición sin routing header.`,
}, f => {
  f.kicker(16, 18, 'La petición');
  f.kicker(232, 18, 'Dataplane Envoy');
  f.kicker(438, 18, 'Dataplane agentgateway');
  let y = 30;
  groups.forEach((group, g) => {
    f.rule(16, y + 4, 624, y + 4, { opacity: 0.5 });
    f.text(16, y + 20, group.name, { size: 11.5, weight: 700, hue: g === 0 ? 'rose' : undefined });
    y += 30;
    for (const row of group.rows) {
      const tls = g === 0;
      f.box({ x: 16, y, w: 196, h: 44, hue: 'olive', title: row.caller[0], sub: row.caller[1], titleSize: 11.5, pad: 8 });
      [[row.envoy, 232], [row.agw, 438]].forEach(([cell, x]) => {
        f.box({ x, y, w: 186, h: 44, hue: cell[2], title: cell[0], sub: cell[1], titleSize: 11.5, pad: 6, dash: tls ? 'dashed' : undefined });
      });
      y += 52;
    }
    y += 4;
  });
});
