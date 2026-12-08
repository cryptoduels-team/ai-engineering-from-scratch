'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-5-1', {
  height: 356,
  title: 'Los dos lugares que revisan un cliente, y qué decide cada uno',
  desc: 'Dos bandas. En la banda superior, kubectl ate sin token file presenta la identidad compartida ate-client a ate-api-server, que acepta un certificado o un bearer JWT y luego aplica las access policies. Esa identidad es un bootstrap owner, así que puede gestionar cada actor. En la banda inferior, tres pods llaman a atenet-router, que exige un certificado de cliente cuyo SPIFFE ID está en una lista. La identidad atenet-client está en la lista y recibe 200 de my-counter-1, en un atespace donde no tiene ningún rol. La identidad ns/probe/sa/default recibe la alerta TLS certificate unknown. Un pod sin certificado recibe una conexión cerrada.',
}, f => {
  f.kicker(20, 18, 'La API: quién puede gestionar actores');
  const cli = f.box({ x: 20, y: 28, w: 200, h: 64, hue: 'olive', pad: 8, title: 'kubectl ate', sub: ['sin --token-file, actúa como', 'ate-system:ate-client'] });
  const api = f.box({ x: 250, y: 28, w: 180, h: 64, hue: 'blue', pad: 8, title: 'ate-api-server', sub: ['certificado o bearer JWT', 'luego las access policies'] });
  const owner = f.box({ x: 460, y: 28, w: 160, h: 64, hue: 'green', pad: 6, title: 'cada actor', sub: ['un bootstrap owner', 'de todos los atespaces'] });
  f.arrow(cli.right(), [api.x - 1, cli.cy], { style: 'call' });
  f.arrow(api.right(), [owner.x - 1, api.cy], { style: 'call' });

  f.kicker(20, 130, 'El router: quién puede llamar un actor');
  const router = f.box({ x: 250, y: 140, w: 180, h: 180, hue: 'indigo', pad: 6, title: 'atenet-router', sub: ['certificado de cliente, y', 'su SPIFFE ID en una lista:', '--ingress-allowed-spiffe-ids'] });
  const rows = [
    { title: 'identidad permitida', sub: 'ns/ate-system/sa/atenet-client', out: ['200 de my-counter-1', 'cualquier actor', 'green'] },
    { title: 'identidad no en la lista', sub: 'ns/probe/sa/default', out: ['alerta TLS', 'certificate unknown', 'rose'] },
    { title: 'sin certificado de cliente', sub: 'un pod plano', out: ['connection closed', 'curl: Broken pipe', 'rose'] },
  ];
  rows.forEach((row, index) => {
    const y = 140 + index * 64;
    const client = f.box({ x: 20, y, w: 200, h: 52, hue: 'olive', pad: 8, titleSize: 11.5, title: row.title, sub: row.sub });
    const [title, sub, hue] = row.out;
    const out = f.box({ x: 460, y, w: 160, h: 52, hue, pad: 5, titleSize: 11.5, title, sub, dash: hue === 'rose' ? 'dashed' : undefined });
    f.arrow(client.right(), [router.x - 1, client.cy], { style: 'call' });
    f.arrow([router.x + router.w, client.cy], [out.x - 1, client.cy], { style: hue === 'rose' ? 'fail' : 'call' });
  });
  f.text(20, 344, 'Los rechazos son los del dataplane Envoy. La lista nombra identidades y ningún atespace.', { size: 11, serif: true, hue: 'ink-soft' });
});
