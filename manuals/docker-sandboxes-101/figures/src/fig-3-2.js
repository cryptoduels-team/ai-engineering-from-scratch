'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-3-2', {
  height: 356,
  title: 'Un commit desde el clone hasta el host',
  desc: 'A la izquierda, el repositorio del host en $CAPTURE/fixtures/repo-clone con main en c7dfd56. Un mount virtiofs read-only lo lleva a la sandbox m101-clone en /run/sandbox/source. El agente trabaja en un clone privado en un volumen ext4 cuyo origin es ese mount, y hace commit 81e11df. Un git push a origin es rechazado por el mount read-only. git-daemon sirve el clone en el puerto 9418, publicado en un puerto de loopback, y el remote del host sandbox-m101-clone lo trae a refs/remotes/sandbox-m101-clone/main y refs/sandboxes/m101-clone/main. Tras sbx rm, el remote desaparece y la entrada refs/sandboxes sobrevive.',
}, f => {
  f.kicker(20, 18, 'host · $CAPTURE/fixtures/repo-clone');
  f.kicker(350, 18, 'sandbox m101-clone');

  const repo = f.box({ x: 20, y: 26, w: 270, h: 50, hue: 'green', title: '.git y working tree', sub: 'main en c7dfd56 second' });
  const mount = f.box({ x: 350, y: 26, w: 270, h: 50, hue: 'green', dash: 'dashed', title: '/run/sandbox/source', sub: 'virtiofs ro · Read-only file system' });
  f.arrow(repo.right(), [mount.x - 1, repo.cy], { style: 'call', label: 'bind mount, ro' });

  f.box({ x: 350, y: 110, w: 270, h: 70, hue: 'green', title: 'clone privado, misma ruta', sub: ['/dev/vde ext4 rw · origin = el mount', 'commit 81e11df, mensaje from sandbox'] });
  f.arrow([560, 76], [560, 109], { style: 'call', label: 'git clone' });
  f.arrow([370, 110], [370, 77], { style: 'fail', label: 'git push: unpacker error' });

  f.box({ x: 350, y: 214, w: 270, h: 50, hue: 'blue', title: 'git-daemon :9418', sub: 'publish: 127.0.0.1:<port>->9418/tcp4' });
  f.arrow([485, 180], [485, 213], { style: 'call', label: 'sirve el clone' });

  f.box({ x: 20, y: 110, w: 270, h: 70, hue: 'teal', title: 'remote sandbox-m101-clone', sub: ['git://127.0.0.1:<port>/repo-clone', 'dos refspecs fetch en .git/config'] });
  f.path('M349 239 H320 V145 H291', { style: 'write' });
  f.text(300, 200, 'git fetch sandbox-m101-clone', { size: 11, hue: 'teal', anchor: 'start', knock: true });

  f.box({ x: 20, y: 214, w: 270, h: 70, hue: 'teal', title: 'tras el fetch', sub: ['sandbox-m101-clone/main 81e11df', 'refs/sandboxes/m101-clone/main 81e11df'] });
  f.arrow([155, 180], [155, 213], { style: 'write' });

  f.box({ x: 20, y: 308, w: 600, h: 36, hue: 'grey', title: 'sbx rm: remote y daemon eliminados, refs/sandboxes/m101-clone/main sobrevive', titleSize: 11.5, weight: 400 });
  f.arrow([155, 284], [155, 307], { style: 'state', packet: false });
});
