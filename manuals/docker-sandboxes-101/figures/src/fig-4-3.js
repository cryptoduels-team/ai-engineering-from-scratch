'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-4-3', {
  height: 458,
  title: 'De spec.yaml a un artifact firmado y dentro de una sandbox',
  desc: 'Fila uno, capturada: el directorio hello-mixin con spec.yaml y files, validado por sbx kit validate y empaquetado por sbx kit pack en hello-mixin.zip. Fila dos, del texto de ayuda y no ejecutada: sbx kit sign con una clave escribe kit.sig.bundle junto a spec.yaml, y sbx kit push con el flag sign publica el manifest a un registro HTTPS con un referrer de firma y un referrer de provenance. Fila tres, no ejecutada: sbx kit verify y sbx kit provenance leen esos referrers de vuelta, junto a los cuatro ajustes que admiten un kit. Fila cuatro, capturada: sbx create con el flag kit construye m101-kit con tree instalado y HELLO.md copiado, sbx kit add añade env-mixin a m101-demo en un container swap, y sbx kit add rechaza hello-mixin porque declara files.',
}, f => {
  f.kicker(20, 18, 'autoría y empaquetado (12-validate.txt, 12-pack.txt)');
  const dir = f.box({ x: 20, y: 28, w: 140, h: 52, hue: 'green', title: 'hello-mixin/', sub: ['spec.yaml, files/'] });
  const validate = f.box({ x: 180, y: 28, w: 130, h: 52, hue: 'blue', title: 'sbx kit validate', sub: ['VALID (directory)'], titleSize: 12, pad: 6 });
  const pack = f.box({ x: 330, y: 28, w: 130, h: 52, hue: 'blue', title: 'sbx kit pack -o', sub: ['Packed artifact to'], titleSize: 12, pad: 8 });
  const zip = f.box({ x: 480, y: 28, w: 140, h: 52, hue: 'green', title: 'hello-mixin.zip', sub: ['spec.yaml y files/'], pad: 8 });
  f.arrow(dir.right(), [validate.x - 1, dir.cy], { style: 'call' });
  f.arrow(validate.right(), [pack.x - 1, dir.cy], { style: 'call' });
  f.arrow(pack.right(), [zip.x - 1, dir.cy], { style: 'write' });

  f.kicker(110, 118, 'firmar y publicar (help-sbx, no ejecutado)');
  const sign = f.box({ x: 20, y: 128, w: 160, h: 66, hue: 'blue', dash: 'dashed', title: 'sbx kit sign --key', sub: ['escribe kit.sig.bundle', 'junto a spec.yaml'], titleSize: 12 });
  const push = f.box({ x: 200, y: 128, w: 180, h: 66, hue: 'blue', dash: 'dashed', title: 'sbx kit push --sign', sub: ['DIR REF, forma elegida por', 'schemaVersion 1 o 2'], titleSize: 12 });
  const registry = f.box({ x: 400, y: 128, w: 220, h: 66, hue: 'grey', dash: 'dashed', title: 'registro HTTPS', sub: ['manifest, config, una capa', 'referrers de firma + provenance'], titleSize: 12 });
  f.arrow([dir.cx, 80], [dir.cx, 127], { style: 'call' });
  f.arrow(sign.right(), [push.x - 1, sign.cy], { style: 'call' });
  f.arrow(push.right(), [registry.x - 1, sign.cy], { style: 'write', label: 'push' });

  f.kicker(20, 232, 'leer de vuelta (no ejecutado)');
  const verify = f.box({ x: 300, y: 242, w: 140, h: 52, hue: 'blue', dash: 'dashed', title: 'sbx kit verify', sub: ['--key cosign.pub'], titleSize: 12 });
  const provenance = f.box({ x: 460, y: 242, w: 160, h: 52, hue: 'blue', dash: 'dashed', title: 'sbx kit provenance', sub: ['UNSIGNED or VERIFIED'], titleSize: 12, pad: 8 });
  f.arrow([registry.cx - 50, 194], [verify.cx, 241], { style: 'reply', packet: false });
  f.arrow([registry.cx + 50, 194], [provenance.cx, 241], { style: 'reply', packet: false });
  f.box({ x: 20, y: 242, w: 276, h: 52, hue: 'teal', title: 'ajustes que admiten un kit', sub: ['kit.allowedSources, kit.requireSignature,', 'kit.trustedSigners, kit.allowLocalKits'], titleSize: 12 });

  f.kicker(20, 332, 'consumir (12-run-kit.txt, 12-kit-add.txt, 12-kit-add-files.txt)');
  f.box({ x: 20, y: 342, w: 200, h: 70, hue: 'blue', title: 'sbx create shell --kit', sub: ['m101-kit: tree instalado,', 'HELLO.md, allow example.com'], titleSize: 12, pad: 8 });
  f.box({ x: 236, y: 342, w: 190, h: 70, hue: 'blue', title: 'sbx kit add env-mixin', sub: ['m101-demo recreado en un', 'swap container, variable fija'], titleSize: 12, pad: 8 });
  f.box({ x: 442, y: 342, w: 178, h: 70, hue: 'rose', title: 'sbx kit add hello-mixin', sub: ['rechazado: el kit', 'declara files'], titleSize: 11.5, pad: 8 });
  f.text(20, 440, 'Los cuadros discontinuos vienen del texto de ayuda y no se ejecutaron. Cada cuadro sólido fue capturado.', { size: 11, serif: true, hue: 'ink-soft' });
});
