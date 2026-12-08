'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, load } = require('../../../_shared/chart.js');

const runs = load(path.join(__dirname, '../../capture/lab/summary/rotation-x86.json')).dataplanes;
const agw = runs.agentgateway;
const envoy = runs.envoy;
const cycle = agw.seconds_between_first_seen;
const one = value => value.toFixed(1);
const list = side => side.changes.map(item => `${one(item.seconds)}`).join(', ');
const old = side => side.changes.map(item => item.requests_with_old_value).join(', ');

module.exports = figure('fig-6-5b', {
  height: 330,
  title: 'Segundos hasta que el upstream vio una credencial cambiada',
  desc: `Un gráfico con un eje temporal logarítmico. El Kubernetes Secret detrás de una regla replaceHeaders se cambió tres veces en cada dataplane, con una petición por segundo desde un actor. En agentgateway el upstream vio el nuevo valor tras ${list(agw)} segundos, y ${old(agw)} requests aún llevaban el valor viejo. En Envoy tomó ${list(envoy)} segundos, y ${old(envoy)} requests llevaban el valor viejo. Los tres primeros tiempos de first-seen en agentgateway están separados por ${cycle.map(v => Math.round(v)).join(' y ')} segundos. Ningún request falló en ningún dataplane, en ${agw.probe_requests} y ${envoy.probe_requests} requests.`,
}, f => {
  const c = chart(f, { x: 60, y: 40, w: 380, h: 230, xDomain: [0.5, 3.5], yDomain: [0.5, 500], yScale: 'log10', xTicks: [1, 2, 3], yTicks: [1, 10, 100, 300], xFormat: v => `cambio ${v}`, yFormat: v => `${v} s`, xLabel: 'cambios del Kubernetes Secret, en orden', yLabel: 'segundos hasta que el upstream vio el nuevo valor, escala log' });
  f.rule(c.px(0.5), c.py(300), c.px(3.5), c.py(300), { hue: 'rose', dash: 'dashed' });
  c.series(agw.changes.map(item => [item.change, item.seconds]), { hue: 'indigo', name: 'agentgateway', r: 3.4 });
  c.series(envoy.changes.map(item => [item.change, item.seconds]), { hue: 'indigo', name: 'Envoy', dash: 'dashed', r: 3.4 });
  for (const item of agw.changes) f.text(c.px(item.change), c.py(item.seconds) + 18, `${one(item.seconds)} s`, { size: 11, anchor: 'middle', hue: 'indigo', knock: true });
  for (const item of envoy.changes) f.text(c.px(item.change), c.py(item.seconds) - 9, `${one(item.seconds)} s`, { size: 11, anchor: 'middle', hue: 'indigo', knock: true });

  f.text(456, c.py(agw.changes[2].seconds) + 22, 'agentgateway', { size: 11.5, weight: 700, hue: 'indigo' });
  f.text(456, c.py(agw.changes[2].seconds) + 37, `valor viejo en ${old(agw)}`, { size: 11, serif: true, hue: 'ink-soft' });
  f.text(456, c.py(agw.changes[2].seconds) + 51, 'requests tras el cambio', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(456, c.py(envoy.changes[2].seconds) + 4, 'Envoy', { size: 11.5, weight: 700, hue: 'indigo' });
  f.text(456, c.py(envoy.changes[2].seconds) + 19, `valor viejo en ${old(envoy)}`, { size: 11, serif: true, hue: 'ink-soft' });
  f.text(456, c.py(envoy.changes[2].seconds) + 33, 'requests tras el cambio', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(456, c.py(300) + 4, '300 s', { size: 11.5, weight: 700, hue: 'rose' });
  f.text(456, c.py(300) + 19, `cada ${Math.round(cycle[0])} s valores nuevos`, { size: 11, serif: true, hue: 'ink-soft' });
  f.text(456, c.py(300) + 33, 'en agentgateway', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(60, 322, `Una petición por segundo. Ningún request falló: ${agw.probe_requests} en agentgateway y ${envoy.probe_requests} en Envoy.`, { size: 11, serif: true, hue: 'ink-soft' });
});
