'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-6-3', {
  height: 236,
  title: 'Prefill y decodificación separados: la KV cache se mueve entre dos servidores',
  desc: 'Un router manda una petición nueva a un servidor de prefill, que calcula el prompt y escribe su KV cache. NixlConnector copia la cache a un servidor de decodificación, que luego transmite los tokens de vuelta. Ambos servidores fijan un kv_connector en --kv-transfer-config.',
}, f => {
  const router = f.box({ x: 20, y: 60, w: 120, h: 54, hue: 'olive', title: 'router', sub: 'elige un par' });
  const pre = f.box({ x: 190, y: 20, w: 170, h: 54, hue: 'plum', title: 'servidor de prefill', titleSize: 11, sub: 'calcula el prompt' });
  const dec = f.box({ x: 190, y: 130, w: 170, h: 54, hue: 'plum', title: 'servidor de decode', titleSize: 11, sub: 'escribe los tokens' });
  const kv = f.box({ x: 440, y: 76, w: 180, h: 54, hue: 'green', title: 'NixlConnector', sub: 'copia bloques de KV' });
  f.arrow([140, 76], [189, 47], { style: 'call', label: '' });
  f.arrow([360, 47], [439, 92], { style: 'write' });
  f.arrow([439, 116], [361, 157], { style: 'write' });
  f.arrow([189, 157], [141, 100], { style: 'event' });
  f.text(20, 214, 'Ambos servidores: --kv-transfer-config con "kv_connector": "NixlConnector".', { size: 11.5, serif: true, hue: 'ink-soft' });
});