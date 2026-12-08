'use strict';

const fs = require('fs');
const path = require('path');
const { figure } = require('../../../_shared/figkit.js');

const data = JSON.parse(fs.readFileSync(path.join(__dirname, '../../capture/lab/summary/dependency-loss-x86.json'), 'utf8'));
const outage = data.outages['kube-apiserver'];
const proxy = outage.summary.proxy;
const running = outage.summary.running;

module.exports = figure('fig-2-3', {
  height: 330,
  title: 'Dos caminos a un actor mientras kube-apiserver está caído',
  desc: `Dos columnas. A la izquierda, curl manda a kubectl ate proxy, que tunnelea a través de kube-apiserver a atenet-router puerto 8444 y luego al actor. Con kube-apiserver caído por ${outage.outage_seconds} segundos, se sirvieron ${proxy.ok_during_outage} de ${proxy.requests_during_outage} peticiones por este camino. A la derecha, un pod con un certificado de cliente manda directo a atenet-router puerto 443, y se sirvieron ${running.ok_during_outage} de ${running.requests_during_outage} peticiones en los mismos ${outage.outage_seconds} segundos.`,
}, f => {
  f.kicker(20, 18, 'A · kubectl ate proxy actor');
  f.kicker(336, 18, 'B · un pod con certificado de cliente');
  f.rule(320, 8, 320, 322, { dash: 'dashed' });
  const left = [
    { hue: 'olive', title: 'curl', sub: 'POST http://localhost:8000/' },
    { hue: 'olive', title: 'kubectl ate proxy actor', sub: 'en tu máquina' },
    { hue: 'rose', title: 'kube-apiserver', sub: `caído ${outage.outage_seconds} s`, dash: 'dashed' },
    { hue: 'indigo', title: 'atenet-router:8444', sub: 'mTLS CONNECT' },
  ];
  const right = [
    { hue: 'olive', title: 'pod e-prober', sub: 'ate-target-actor: lab-e/e-run' },
    { hue: 'indigo', title: 'atenet-router:443', sub: 'revisa el ID SPIFFE' },
    { hue: 'violet', title: 'worker pod', sub: 'CONNECT al puerto 8443' },
    { hue: 'green', title: 'actor e-run', sub: 'ACTOR_STATE_RUNNING' },
  ];
  left.forEach((item, index) => {
    const y = 30 + index * 66;
    f.box({ x: 20, y, w: 284, h: 42, ...item });
    if (index < left.length - 1) {
      f.beat(index + 1);
      f.arrow([162, y + 42], [162, y + 65], { style: index >= 1 ? 'fail' : 'call' });
      f.beat(0);
    }
  });
  right.forEach((item, index) => {
    const y = 30 + index * 66;
    f.box({ x: 336, y, w: 284, h: 42, ...item });
    if (index < right.length - 1) {
      f.beat(index + 4);
      f.arrow([478, y + 42], [478, y + 65], { style: index === 1 ? 'event' : 'call' });
      f.beat(0);
    }
  });
  f.text(162, 300, `${proxy.ok_during_outage} de ${proxy.requests_during_outage} peticiones servidas`, { size: 12.5, weight: 700, anchor: 'middle', hue: 'rose' });
  f.text(478, 300, `${running.ok_during_outage} de ${running.requests_during_outage} peticiones servidas`, { size: 12.5, weight: 700, anchor: 'middle', hue: 'green' });
  f.text(162, 318, 'todas hicieron timeout en el cliente', { size: 11, serif: true, anchor: 'middle', hue: 'ink-soft' });
  f.text(478, 318, 'kube-apiserver no está en este camino', { size: 11, serif: true, anchor: 'middle', hue: 'ink-soft' });
});
