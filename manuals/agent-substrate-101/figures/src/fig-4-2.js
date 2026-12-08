'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-4-2', {
  height: 356,
  title: 'Qué hay entre un actor y el node en cada clase de sandbox',
  desc: 'Dos columnas de capas apiladas, leídas desde el node abajo hasta el actor arriba. En la clase gvisor, un worker pod corre ateworker-gvisor, que arranca un runsc Sentry por cada actor, y cada container del actor comparte ese Sentry. En la clase microvm, el node debe tener el device /dev/kvm, un worker pod corre ateworker-microvm, que arranca Cloud Hypervisor y virtiofsd, y los containers del actor corren en un guest kernel con un cgroup cada uno.',
}, f => {
  f.kicker(20, 18, 'Clase gvisor');
  f.kicker(336, 18, 'Clase microvm');
  f.rule(320, 8, 320, 348, { dash: 'dashed' });
  const left = [
    { hue: 'green', title: 'containers del actor', sub: 'los límites aplican al actor entero' },
    { hue: 'violet', title: 'runsc Sentry', sub: 'un kernel en user space, uno por actor' },
    { hue: 'violet', title: 'worker pod, ateworker-gvisor', sub: 'root, SYS_ADMIN, NET_ADMIN' },
    { hue: 'grey', title: 'node', sub: 'cualquier node Linux' },
  ];
  const right = [
    { hue: 'green', title: 'containers del actor', sub: 'un guest cgroup por container' },
    { hue: 'violet', title: 'guest kernel', sub: 'Kata guest en Cloud Hypervisor, virtiofsd' },
    { hue: 'violet', title: 'worker pod, ateworker-microvm', sub: 'root, SYS_ADMIN, NET_ADMIN' },
    { hue: 'grey', title: 'node con /dev/kvm', sub: 'atelet lo ofrece como ate.dev/kvm' },
  ];
  [[left, 20], [right, 336]].forEach(([column, x]) => {
    column.forEach((item, index) => {
      const y = 30 + index * 68;
      f.box({ x, y, w: 284, h: 48, ...item });
      if (index < column.length - 1) f.arrow([x + 142, y + 67], [x + 142, y + 49], { style: 'call' });
    });
  });
  f.text(20, 318, 'snapshot de archivos: bundles de runsc checkpoint', { size: 11, serif: true, hue: 'teal' });
  f.text(336, 318, 'snapshot de archivos: archivos tar', { size: 11, serif: true, hue: 'teal' });
  f.text(20, 338, 'límite mínimo de memoria: ninguno', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(336, 338, 'límite mínimo de memoria: 128 MiB', { size: 11, serif: true, hue: 'ink-soft' });
});
