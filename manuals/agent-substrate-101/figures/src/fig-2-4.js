'use strict';

const fs = require('fs');
const path = require('path');
const { figure, color } = require('../../../_shared/figkit.js');

const log = fs.readFileSync(path.join(__dirname, '../../capture/lab/A-quickstart/60-state.log'), 'utf8').split('\n');
const pods = log.map(line => line.trim().split(/\s+/)).filter(cols => cols.length > 8 && /^\d+\/\d+$/.test(cols[2])).map(cols => ({ ns: cols[0], name: cols[1], ready: cols[2], status: cols[3] }));
const of = (ns, prefix) => pods.filter(pod => pod.ns === ns && pod.name.startsWith(prefix));
const describe = (ns, prefix, kind) => {
  const found = of(ns, prefix);
  if (!found.length) throw new Error(`fig-2-4: no pod ${ns}/${prefix}`);
  const containers = Number(found[0].ready.split('/')[1]);
  if (found[0].status === 'Completed') return 'Job, Completed';
  const count = `${found.length} ${found.length === 1 ? 'pod' : 'pods'}`;
  const each = containers === 1 ? '' : `, ${containers} containers${found.length > 1 ? ' c/u' : ''}`;
  if (kind && found.length === 1) return containers === 1 ? `${kind}, 1 pod` : `${kind}${each}`;
  return `${count}${each}`;
};
const system = [
  ['ate-api-server', 'blue', ''], ['ate-controller', 'blue', ''],
  ['ate-idp-server', 'blue', ''], ['atelet', 'violet', 'DaemonSet'],
  ['atenet-router', 'indigo', ''], ['atenet-egress', 'indigo', ''],
  ['k8s-credential-provider', 'indigo', ''], ['postgres-0', 'teal', 'StatefulSet'],
  ['rustfs-5', 'teal', 'object store'], ['rustfs-bucket-init', 'grey', ''],
];
const running = ns => pods.filter(pod => pod.ns === ns && pod.status === 'Running').length;

module.exports = figure('fig-2-4', {
  height: 414,
  title: 'Qué creó la instalación en kind-control-plane',
  desc: `El namespace ate-system tiene ${running('ate-system')} pods en ejecución y un Job terminado: ate-api-server, ate-controller, ate-idp-server, atelet, atenet-router, atenet-egress, k8s-credential-provider, postgres-0, rustfs y rustfs-bucket-init. El namespace podcertificate-controller-system contiene a podcertificate-controller. El namespace ate-demo-counter contiene los ${running('ate-demo-counter')} pods worker del WorkerPool counter. El namespace otel-system contiene jaeger, opentelemetry-collector y prometheus. Dos cuadros al fondo dicen dónde viven los objetos: etcd contiene los tres custom resources WorkerPool, SandboxConfig y CSIDriverConfig, y Postgres contiene atespaces, templates, actors, workers y policies.`,
}, f => {
  f.kicker(20, 18, `ate-system · ${running('ate-system')} pods en ejecución, 1 Job terminado`);
  f.rect(20, 26, 400, 240, { fill: color('paper'), stroke: color('ink-mute') });
  system.forEach(([prefix, hue, kind], index) => {
    const x = 28 + (index % 2) * 196;
    const y = 34 + Math.floor(index / 2) * 46;
    f.box({ x, y, w: 188, h: 40, hue, title: prefix === 'rustfs-5' ? 'rustfs' : prefix, sub: describe('ate-system', prefix, kind), titleSize: 11.5, pad: 4, dash: hue === 'grey' ? 'dashed' : undefined });
  });
  f.kicker(20, 290, 'podcertificate-controller-system');
  f.box({ x: 20, y: 298, w: 400, h: 40, hue: 'blue', title: 'podcertificate-controller', sub: `firma certificados de pod, ${describe('podcertificate-controller-system', 'podcertificate-controller', '')}`, titleSize: 11.5 });
  f.kicker(436, 18, 'ate-demo-counter');
  f.box({ x: 436, y: 26, w: 184, h: 58, hue: 'violet', title: 'counter', sub: [`WorkerPool, ${running('ate-demo-counter')} pods worker`, 'image ateworker-gvisor'], titleSize: 11.5, pad: 6 });
  f.kicker(436, 110, 'otel-system');
  ['jaeger', 'opentelemetry-collector', 'prometheus'].forEach((name, index) => {
    if (!of('otel-system', name).length) throw new Error(`fig-2-4: no pod otel-system/${name}`);
    f.box({ x: 436, y: 118 + index * 36, w: 184, h: 30, hue: 'grey', title: name, titleSize: 11.5, pad: 6, weight: 400 });
  });
  f.kicker(436, 242, 'kube-system');
  f.box({ x: 436, y: 250, w: 184, h: 40, hue: 'grey', title: 'Kubernetes v1.37.0', sub: `${running('kube-system')} pods, no de Substrate`, titleSize: 11.5, pad: 6 });
  f.kicker(20, 360, 'Dónde viven los objetos');
  f.box({ x: 20, y: 368, w: 290, h: 40, hue: 'grey', title: 'etcd: 3 custom resources', sub: 'WorkerPool, SandboxConfig, CSIDriverConfig', titleSize: 12 });
  f.box({ x: 330, y: 368, w: 290, h: 40, hue: 'teal', title: 'Postgres: todos los demás objetos', sub: 'atespaces, templates, actors, workers, policies', titleSize: 12, pad: 4 });
});
