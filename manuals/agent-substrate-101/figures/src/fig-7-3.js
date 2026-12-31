'use strict';

const { figure } = require('../../../_shared/figkit.js');

const project = [
  { hue: 'grey', title: 'Cluster GKE Standard', sub: 'versión 1.37, canal Rapid, Dataplane V2' },
  { hue: 'teal', title: 'dos buckets de Cloud Storage', sub: 'snapshots, y el kernel y rootfs del microVM' },
  { hue: 'grey', title: 'Artifact Registry: ate-images', sub: 'las imágenes que construye el instalador' },
  { hue: 'grey', title: 'ate-snapshot-transfer', sub: 'una service account, con sus permisos de IAM' },
  { hue: 'grey', title: 'Dashboards de Cloud Monitoring', sub: 'latencia, tamaño de snapshot, tráfico gRPC' },
];
const cluster = [
  { hue: 'blue', title: 'ate-api-server', sub: 'con ate-controller y ate-idp-server' },
  { hue: 'indigo', title: 'atenet-router, atenet-egress', sub: 'el dataplane' },
  { hue: 'violet', title: 'atelet', sub: 'un DaemonSet privilegiado en cada node' },
  { hue: 'teal', title: 'PostgreSQL', sub: 'un StatefulSet en un disk de 500 GiB' },
  { hue: 'violet', title: 'tres CRDs, y las CAs para mTLS', sub: 'WorkerPool, SandboxConfig, CSIDriverConfig' },
];

module.exports = figure('fig-7-3', {
  height: 396,
  title: 'Qué crea el instalador de GKE, y quién lo opera',
  desc: 'El instalador corre en tu máquina y llama dos herramientas. La herramienta setup-gcp crea cinco cosas en tu proyecto de Google Cloud: un cluster GKE Standard, dos buckets, un repositorio de Artifact Registry, una service account, y dashboards. La herramienta ate-setup instala cinco cosas en el cluster que tú operas: el control plane, el dataplane, atelet, PostgreSQL en un disk de 500 GiB, y los CRDs.',
}, f => {
  f.box({ x: 20, y: 12, w: 600, h: 40, hue: 'grey', title: 'el instalador, en tu máquina', sub: 'git, Go y Docker con buildx. No corre en Cloud Shell.', titleSize: 12 });
  f.arrow([165, 52], [165, 92], { style: 'call', label: 'setup-gcp' });
  f.arrow([475, 52], [475, 92], { style: 'call', label: 'ate-setup' });
  f.kicker(20, 110, 'en tu proyecto de Google Cloud');
  f.kicker(330, 110, 'en el cluster, operado por ti');
  project.forEach((item, index) => f.box({ x: 20, y: 120 + index * 54, w: 290, h: 44, titleSize: 11.5, ...item }));
  cluster.forEach((item, index) => f.box({ x: 330, y: 120 + index * 54, w: 290, h: 44, titleSize: 11.5, ...item }));
});
