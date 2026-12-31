'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-1-3', {
  height: 300,
  title: 'Una petición por los tres procesos de vLLM',
  desc: 'El cliente envía una solicitud HTTP al servidor de la API. El servidor tokeniza el texto y envía la solicitud por ZeroMQ al núcleo del motor. El núcleo programa la ejecución y envía el lote al proceso que gestiona cada GPU. Los identificadores de los tokens vuelven por la misma ruta. El servidor de la API transmite el texto al cliente por partes.',
}, f => {
  f.kicker(20, 18, 'tú');
  f.kicker(160, 18, 'proceso 1');
  f.kicker(330, 18, 'proceso 2');
  f.kicker(500, 18, 'uno por cada GPU');
  const client = f.box({ x: 20, y: 40, w: 116, h: 64, hue: 'olive', title: 'cliente', sub: ['curl, OpenAI', 'SDK, bench'] });
  const api = f.box({ x: 160, y: 40, w: 150, h: 64, hue: 'blue', title: 'servidor de la API', titleSize: 11, sub: ['rutas HTTP', 'tokenizador'] });
  const core = f.box({ x: 330, y: 40, w: 150, h: 64, hue: 'blue', title: 'núcleo del motor', titleSize: 11.5, sub: ['planificador', 'KVCacheManager'] });
  const worker = f.box({ x: 500, y: 40, w: 120, h: 64, hue: 'violet', title: 'proceso de GPU', titleSize: 11, sub: ['GPUModelRunner', 'pasada directa'] });
  f.arrow([136, 62], [159, 62], { style: 'call' });
  f.arrow([310, 62], [329, 62], { style: 'call' });
  f.arrow([480, 62], [499, 62], { style: 'call' });
  f.arrow([499, 88], [481, 88], { style: 'reply' });
  f.arrow([329, 88], [311, 88], { style: 'reply' });
  f.arrow([159, 88], [137, 88], { style: 'event' });
  f.step(148, 50, 1);
  f.step(320, 50, 2);
  f.step(490, 50, 3);
  const keyed = [
    [1, 'petición HTTP, entra texto', 140],
    [2, 'mensaje ZeroMQ con los identificadores de los tokens', 164],
    [3, 'cola de memoria compartida, un lote por paso', 188],
  ];
  keyed.forEach(([n, label, y]) => {
    f.step(42, y - 4, n);
    f.text(72, y, label, { size: 11.5, serif: true, hue: 'ink-soft' });
  });
  f.line(24, 208, 60, 208, { style: 'reply', head: false });
  f.text(72, 212, 'los identificadores de los tokens regresan tras cada paso', { size: 11.5, serif: true, hue: 'ink-soft' });
  f.line(24, 232, 60, 232, { style: 'event', head: false });
  f.text(72, 236, 'el cliente recibe el texto por partes', { size: 11.5, serif: true, hue: 'ink-soft' });
  f.text(20, 280, 'El motor registra los fallos del proceso de GPU. Un tokenizador lento retrasa la entrega de tokens.', { size: 11, serif: true, hue: 'ink-soft' });
});