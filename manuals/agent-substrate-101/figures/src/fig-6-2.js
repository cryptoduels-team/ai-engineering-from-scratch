'use strict';

const fs = require('fs');
const path = require('path');
const { figure, color } = require('../../../_shared/figkit.js');

const results = fs.readFileSync(path.join(__dirname, '../../capture/lab/F-egress/envoy/20-results.txt'), 'utf8');
const actorIp = /inet (169\.254\.[0-9.]+\/30)/.exec(results)[1];
const relayIp = /nameserver ([0-9.]+)/.exec(results)[1];
const gatewayIp = /RemoteAddr: ([0-9.]+):/.exec(results)[1];

module.exports = figure('fig-6-2', {
  height: 296,
  title: 'Dónde se decide una conexión saliente de un actor',
  desc: `El actor f-main en ${actorIp} manda consultas DNS al DNS relay en ${relayIp} y toda conexión TCP a atunnel. Ambos están en el worker pod. El relay reenvía al DNS del cluster los nombres que lista la política y responde NXDOMAIN para los demás. atunnel abre un CONNECT de mutual TLS a atenet-egress, que revisa la petición y se conecta al host upstream whoami. El upstream ve ${gatewayIp}. Una petición fuera de la política recibe 403 o un reset. Ambos checks leen la EgressPolicy de f-main desde ate-api-server, y el relay la mantiene en caché por 5 segundos.`,
}, f => {
  const api = f.box({ x: 240, y: 20, w: 200, h: 46, hue: 'blue', pad: 6, title: 'ate-api-server', sub: 'EgressPolicy default de f-main' });

  f.rect(160, 92, 174, 180, { fill: 'none', stroke: color('violet-ink'), dash: 'dashed' });
  f.kicker(170, 110, 'Worker pod', { hue: 'violet' });
  const actor = f.box({ x: 16, y: 163, w: 124, h: 52, hue: 'green', title: 'actor f-main', sub: actorIp });
  const relay = f.box({ x: 172, y: 120, w: 150, h: 46, hue: 'violet', title: 'DNS relay', sub: `${relayIp}:53` });
  const tunnel = f.box({ x: 172, y: 212, w: 150, h: 46, hue: 'violet', title: 'atunnel', sub: 'certificado del actor' });
  const dns = f.box({ x: 450, y: 120, w: 120, h: 46, hue: 'grey', title: 'cluster DNS', sub: 'CoreDNS' });
  const egress = f.box({ x: 400, y: 212, w: 120, h: 46, hue: 'indigo', pad: 6, title: 'atenet-egress', sub: 'revisa la petición' });
  const upstream = f.box({ x: 548, y: 212, w: 80, h: 46, hue: 'olive', pad: 6, title: 'whoami', sub: 'upstream' });

  f.path(`M${actor.cx} ${actor.y} V${relay.cy} H${relay.x - 1}`, { style: 'call' });
  f.text(actor.cx + 6, relay.cy - 7, 'consulta DNS', { size: 11, serif: true, hue: 'ink-soft' });
  f.path(`M${actor.cx} ${actor.y + actor.h} V${tunnel.cy} H${tunnel.x - 1}`, { style: 'call' });
  f.text(16, tunnel.cy + 18, 'toda conexión TCP', { size: 11, serif: true, hue: 'ink-soft' });

  f.arrow(relay.right(), [dns.x - 1, relay.cy], { style: 'call', label: 'nombres listados', labelX: 380, labelSize: 11 });
  f.text(relay.x, relay.y + relay.h + 33, 'otros nombres: NXDOMAIN', { size: 11, hue: 'rose' });
  f.arrow(tunnel.right(), [egress.x - 1, tunnel.cy], { style: 'event', label: 'CONNECT', note: 'mutual TLS', labelX: 367 });
  f.arrow(egress.right(), [upstream.x - 1, egress.cy], { style: 'call' });
  f.text(upstream.cx, upstream.y - 9, `ve ${gatewayIp}`, { size: 11, serif: true, hue: 'ink-soft', anchor: 'middle' });
  f.text(egress.x, egress.y + egress.h + 18, 'fuera de la política: 403 o reset', { size: 11, hue: 'rose' });

  f.line(280, api.y + api.h, 280, relay.y - 1, { style: 'reply' });
  f.text(288, 84, 'política, en caché 5 s', { size: 11, serif: true, hue: 'ink-soft', knock: true });
  f.line(432, api.y + api.h, 432, egress.y - 1, { style: 'reply' });
  f.text(440, 192, 'política', { size: 11, serif: true, hue: 'ink-soft' });
});
