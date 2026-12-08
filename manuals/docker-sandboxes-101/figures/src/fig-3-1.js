'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

module.exports = figure('fig-3-1', {
  height: 470,
  title: 'Las capas de m101-demo y sus puertas',
  desc: 'Una fila del host con la CLI de sbx, el daemon sandboxd, el keychain y el proxy de forward en gateway.docker.internal:3128. Debajo, una línea discontinua del hypervisor marca el guest: el kernel Linux 7.0.14 aarch64 con páginas de 16384 bytes en Ubuntu 26.04.1, containerd v2.3.5, un Docker Engine 29.8.1 privado, el container del agente corriendo como uid 1000 con los grupos sudo y docker, y el workspace montado por virtiofs con la misma ruta. Una columna a la derecha nombra cinco puertas a través de la frontera: red, secreto, MCP, SSH agent y bind mount, cada una con la línea del guest que la abre.',
}, f => {
  f.kicker(20, 18, 'host · macOS 26.2 arm64 · sbx 0.47.0');
  f.box({ x: 20, y: 26, w: 90, h: 44, hue: 'grey', title: 'sbx', sub: 'CLI', titleSize: 12 });
  f.box({ x: 118, y: 26, w: 150, h: 44, hue: 'grey', title: 'sandboxd', sub: 'sandboxd.sock', titleSize: 12 });
  f.box({ x: 276, y: 26, w: 110, h: 44, hue: 'teal', title: 'keychain', sub: 'secret store', titleSize: 12 });
  f.box({ x: 394, y: 26, w: 226, h: 44, hue: 'indigo', title: 'proxy de forward :3128', sub: 'gateway.docker.internal', titleSize: 12 });

  f.rule(20, 88, 620, 88, { dash: 'dashed' });
  f.text(20, 83, 'hypervisor · kern.hv_support es 1', { size: 11, hue: 'ink-soft', knock: true });

  f.kicker(20, 110, 'guest · m101-demo');
  f.rect(20, 118, 420, 330, { fill: color('paper'), stroke: color('ink-mute') });
  f.box({ x: 32, y: 130, w: 396, h: 50, hue: 'blue', title: 'kernel Linux 7.0.14 aarch64', sub: 'Ubuntu 26.04.1 LTS · getconf PAGESIZE 16384' });
  f.box({ x: 32, y: 192, w: 396, h: 50, hue: 'blue', title: 'containerd v2.3.5', sub: 'runc 1.5.1 · erofs root · overlay /' });
  f.box({ x: 32, y: 254, w: 396, h: 50, hue: 'blue', title: 'Docker Engine 29.8.1, privado', sub: 'imágenes y containers quedan en la VM' });
  f.box({ x: 32, y: 316, w: 396, h: 50, hue: 'blue', title: 'container del agente', sub: 'uid=1000(agent) groups sudo, docker' });
  f.box({ x: 32, y: 378, w: 396, h: 56, hue: 'green', title: '$CAPTURE/fixtures/repo', sub: ['virtiofs rw en la misma ruta', '/etc/resolv.conf: virtiofs ro bind'] });
  f.arrow([230, 180], [230, 191], { style: 'call', packet: false });
  f.arrow([230, 242], [230, 253], { style: 'call', packet: false });
  f.arrow([230, 304], [230, 315], { style: 'call', packet: false });

  f.kicker(470, 110, 'puertas');
  const doors = [
    { y: 130, hue: 'indigo', title: 'red', sub: 'HTTPS_PROXY :3128' },
    { y: 192, hue: 'teal', title: 'secreto', sub: 'sentinel proxy-managed' },
    { y: 254, hue: 'olive', title: 'MCP', sub: 'MCP_GATEWAY_URL' },
    { y: 316, hue: 'grey', title: 'SSH agent', sub: '/run/ssh-agent.sock' },
    { y: 378, hue: 'green', title: 'bind mount', sub: 'ruta del host, rw' },
  ];
  for (const door of doors) {
    const box = f.box({ x: 460, y: door.y, w: 160, h: 50, hue: door.hue, title: door.title, sub: door.sub, titleSize: 12 });
    f.arrow(box.left(), [441, box.cy], { style: 'call', hue: door.hue, packet: false });
  }
});
