'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

function rows(f, y, entries) {
  entries.forEach(([key, value], index) => {
    const top = y + index * 24;
    f.rect(20, top, 600, 24, { fill: color('paper'), stroke: color('panel-edge') });
    f.text(30, top + 16, key, { size: 11, hue: 'ink-soft' });
    f.text(280, top + 16, value, { size: 11 });
  });
  return y + entries.length * 24;
}

module.exports = figure('fig-6-4', {
  height: 488,
  title: 'El archivo de agente como artifact OCI',
  desc: 'Arriba: docker-agent share push manda fixtures/agents/files.yaml al registro local localhost:15000 como m101/agent:v1. share pull escribe una copia idéntica llamada localhost:15000_m101_agent:v1.yaml en el directorio actual, y docker-agent run con la referencia responde que README.md tiene 1 línea. Abajo: el manifest que sirve el registro. Su mediaType es el OCI image manifest, su artifactType es application/vnd.docker.agent.config.v1+json, y el config y la única capa conservan media types de imagen Docker. Cuatro annotations: io.docker.agent.version e io.docker.cagent.version, ambas v1.149.0, y las claves OCI created y description. Con --key, la prueba queda registrada como más annotations, algo que esta capture no hizo.',
}, f => {
  const file = f.box({ x: 20, y: 30, w: 140, h: 56, hue: 'violet', title: 'files.yaml', sub: ['agente root', 'filesystem, shell'] });
  const registry = f.box({ x: 240, y: 30, w: 150, h: 120, hue: 'grey', title: 'localhost:15000', sub: ['m101/agent:v1', 'plain HTTP', 'registry:2'] });
  const pulled = f.box({ x: 470, y: 30, w: 150, h: 56, hue: 'violet', title: 'share pull', sub: ['YAML idéntico', 'en el dir actual'] });
  const run = f.box({ x: 470, y: 100, w: 150, h: 50, hue: 'violet', title: 'run por referencia', titleSize: 11.5, sub: 'README.md has 1 line.' });
  f.arrow(file.right(), [registry.x - 1, file.cy], { style: 'call', label: 'share push', labelSize: 11 });
  f.arrow([registry.x + registry.w, pulled.cy], [pulled.x - 1, pulled.cy], { style: 'reply', label: 'share pull', labelSize: 11 });
  f.arrow([registry.x + registry.w, run.cy], [run.x - 1, run.cy], { style: 'reply', label: 'run', labelSize: 11 });

  f.box({ x: 20, y: 170, w: 600, h: 26, hue: 'grey', title: 'manifest de m101/agent:v1, tal como lo sirve el registro', titleSize: 12, align: 'left' });
  rows(f, 196, [
    ['mediaType', 'application/vnd.oci.image.manifest.v1+json'],
    ['artifactType', 'application/vnd.docker.agent.config.v1+json'],
    ['config', 'application/vnd.docker.container.image.v1+json'],
    ['layers[0]', 'application/vnd.docker.image.rootfs.diff.tar.gzip'],
  ]);
  f.box({ x: 20, y: 300, w: 600, h: 26, hue: 'violet', title: 'annotations', titleSize: 12, align: 'left' });
  rows(f, 326, [
    ['io.docker.agent.version', 'v1.149.0'],
    ['io.docker.cagent.version', 'v1.149.0, la clave legacy'],
    ['org.opencontainers.image.created', '<ts>'],
    ['org.opencontainers.image.description', 'OCI artifact containing files.yaml'],
  ]);
  f.box({ x: 20, y: 434, w: 600, h: 40, hue: 'grey', dash: 'dashed', title: 'con --key: se añade una firma o MAC como annotations, no en esta capture', titleSize: 11.5, weight: 400 });
});
