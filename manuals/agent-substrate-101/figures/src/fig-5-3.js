'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-5-3', {
  height: 348,
  title: 'Cómo un actor JWT llega al servicio que llama un actor',
  desc: 'Una secuencia con cuatro líneas de vida: el actor session-01a1cf43, el gateway de egress atenet-egress, ate-api-server, y el servicio kagent-controller en el puerto 8083. El actor manda una petición HTTP plana. El gateway matchea la regla de egress, llama a MintActorJwt con la audience kagent-runtime y 300 segundos, reemplaza el header authorization con el token, y manda la petición a continuación. El servicio responde 200. El actor nunca retiene el token.',
}, f => {
  const lanes = [
    { x: 104, hue: 'green', title: 'actor', sub: 'session-01a1cf43' },
    { x: 256, hue: 'indigo', title: 'atenet-egress', sub: 'gateway de egress' },
    { x: 408, hue: 'blue', title: 'ate-api-server', sub: 'firma con ES256' },
    { x: 560, hue: 'plum', title: 'kagent-controller', sub: 'puerto 8083' },
  ];
  lanes.forEach(lane => {
    f.box({ x: lane.x, y: 16, w: 140, h: 44, hue: lane.hue, title: lane.title, sub: lane.sub, anchor: 'middle', titleSize: 12, pad: 6 });
    f.lifeline(lane.x, 60, 340);
  });
  const [actor, gw, api, svc] = lanes.map(lane => lane.x);
  f.step(20, 92, 1);
  f.arrow([actor, 92], [gw - 1, 92], { style: 'call', label: 'HTTP request', note: 'sin credencial' });
  f.step(20, 148, 2);
  f.box({ x: gw, y: 126, w: 190, h: 44, hue: 'indigo', anchor: 'middle', pad: 6, sub: ['matchea: http, puerto 8083', 'effect: actorJwt'] });
  f.step(20, 204, 3);
  f.arrow([gw, 204], [api - 1, 204], { style: 'call', label: 'MintActorJwt', note: 'kagent-runtime, 300 s' });
  f.arrow([api, 248], [gw + 1, 248], { style: 'reply', label: 'token' });
  f.step(20, 290, 4);
  f.arrow([gw, 290], [svc - 1, 290], { style: 'call', label: 'authorization: Bearer token', labelX: 408 });
  f.arrow([svc, 326], [actor + 1, 326], { style: 'reply', label: '200', labelX: 180 });
});
