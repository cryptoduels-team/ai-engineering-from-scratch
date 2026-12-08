'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

module.exports = figure('fig-1-1', {
  height: 452,
  title: 'Qué poseen sbx y qué poseen docker-agent',
  desc: 'Dos columnas sobre dos bandas. En la banda del host, sbx posee la CLI sbx v0.47.0, el daemon sandboxd en su socket, el macOS Keychain que guarda los secretos, y el proxy en gateway.docker.internal:3128. docker-agent posee el binario docker-agent v1.149.0, el archivo de agente, el kit preparado bajo sandbox-kits, y la lista de permitidos persistente con localhost:12434. Una línea discontinua marca el hypervisor. En la banda del guest, sbx posee el kernel Linux 7.0.14, el Docker Engine 29.8.1 privado, el mount del workspace por virtiofs con la misma ruta, y el entorno con variables de proxy y claves gestionadas por el proxy. docker-agent solo posee el bucle interno: el proceso docker-agent, sus herramientas de filesystem y shell, y su llamada al modelo.',
}, f => {
  f.text(20, 18, 'poseído por sbx', { size: 12, weight: 700, hue: 'blue' });
  f.text(336, 18, 'poseído por docker-agent', { size: 12, weight: 700, hue: 'violet' });
  f.rule(320, 8, 320, 444, { dash: 'dashed' });

  f.kicker(20, 42, 'host · macOS 26.2 arm64');
  const host = [
    { x: 20, y: 50, hue: 'blue', title: 'sbx v0.47.0', sub: 'la CLI que escribes' },
    { x: 164, y: 50, hue: 'blue', title: 'sandboxd', sub: 'sandboxd.sock' },
    { x: 20, y: 110, hue: 'teal', title: 'Keychain', sub: 'sbx secret set' },
    { x: 164, y: 110, hue: 'indigo', title: 'proxy :3128', sub: 'política, key swap' },
  ];
  for (const item of host) f.box({ ...item, w: 140, h: 46, titleSize: 12 });
  const agentHost = [
    { x: 336, y: 50, hue: 'violet', title: 'docker-agent', sub: 'v1.149.0, Homebrew' },
    { x: 482, y: 50, hue: 'violet', title: 'agent file', sub: 'files-sandbox.yaml' },
    { x: 336, y: 110, hue: 'green', title: 'sandbox-kits/<hash>', sub: 'el kit preparado' },
    { x: 482, y: 110, hue: 'teal', title: 'allowlist', sub: 'localhost:12434' },
  ];
  for (const item of agentHost) f.box({ ...item, w: 138, h: 46, titleSize: 11, pad: 5 });

  f.rule(20, 178, 620, 178, { dash: 'dashed' });
  f.text(30, 182, 'Hypervisor.framework · kern.hv_support: 1', { size: 11, hue: 'ink-soft', knock: true });

  f.kicker(20, 208, 'guest · una microVM por sandbox');
  f.rect(20, 216, 290, 228, { fill: color('paper'), stroke: color('ink-mute') });
  const guest = [
    { y: 226, hue: 'blue', title: 'Linux 7.0.14 aarch64', sub: 'su propio kernel, Ubuntu 26.04.1' },
    { y: 280, hue: 'blue', title: 'Docker Engine 29.8.1', sub: 'sus containers quedan fuera de docker ps' },
    { y: 334, hue: 'green', title: 'mount del workspace', sub: 'virtiofs rw, misma ruta absoluta' },
    { y: 388, hue: 'indigo', title: 'entorno', sub: 'HTTPS_PROXY, claves proxy-managed' },
  ];
  for (const item of guest) f.box({ x: 30, w: 270, h: 46, titleSize: 12, ...item });

  f.rect(336, 216, 284, 228, { fill: color('paper'), stroke: color('ink-mute') });
  const loop = [
    { y: 226, hue: 'violet', title: 'proceso docker-agent', sub: 'el bucle: modelo, tools, sub-agentes' },
    { y: 280, hue: 'olive', title: 'filesystem, shell', sub: 'herramientas en la VM' },
    { y: 334, hue: 'plum', title: 'llamada al modelo', sub: 'host.docker.internal:12434' },
  ];
  for (const item of loop) f.box({ x: 346, w: 264, h: 46, titleSize: 12, ...item });
  f.text(478, 414, 'nada más en el guest', { size: 11, serif: true, italic: true, hue: 'ink-soft', anchor: 'middle' });
});
