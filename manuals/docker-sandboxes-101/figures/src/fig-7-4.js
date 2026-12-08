'use strict';

const { figure } = require('../../../_shared/figkit.js');

const confirmed = [
  { hue: 'teal', title: 'sentinel dentro, secreto real fuera', sub: '10-env-sentinel.txt, 10-receiver.log' },
  { hue: 'indigo', title: 'default deny en example.com:443', sub: '09-blocked.txt, 09-check-verbose.json' },
  { hue: 'blue', title: 'Docker Engine 29.8.1 privado adentro', sub: '04-guest.txt' },
  { hue: 'green', title: 'obtenido vía sandbox-m101-clone', sub: '08-clone-host.txt' },
  { hue: 'indigo', title: 'proxy gateway.docker.internal:3128', sub: '04-env.txt' },
  { hue: 'olive', title: 'MCP_GATEWAY_URL fijado adentro', sub: '11-static-inside.txt' },
  { hue: 'violet', title: 'toolsets imprime 27 tipos', sub: '16-toolsets.txt' },
  { hue: 'plum', title: 'ai/qwen3:4b en DMR, sin key', sub: '25-doctor.txt, 27-inside-run.txt' },
];

const reported = [
  { hue: 'grey', title: 'HTTPS re-firmado por proxy MITM', sub: 'issue #12, sin revisar' },
  { hue: 'grey', title: 'el VMM es libkrun', sub: 'talk 2026-01-14, sin verificar' },
  { hue: 'grey', title: 'un arranque en decenas de ms', sub: 'talk 2026-02-10, K35 sin correr' },
  { hue: 'grey', title: 'una firma de kit verifica', sub: 'sbx kit sign, sin grabar' },
  { hue: 'grey', title: 'sbx policy approval no es comando', sub: 'el body 403 lo nombra, nunca corrido' },
  { hue: 'rose', title: 'host permitido como vía de fuga', sub: 'HN 2026-08-10, ambos lados impresos' },
];

module.exports = figure('fig-7-4', {
  height: 440,
  title: 'Confirmado por un archivo, o solo reportado',
  desc: 'Dos columnas. La columna izquierda lista ocho afirmaciones que confirma un archivo de capture grabado: el sentinel adentro y el secreto real afuera, default deny en example.com:443, un Docker Engine 29.8.1 privado adentro, commits obtenidos a través del remote sandbox-m101-clone, el proxy en gateway.docker.internal:3128, MCP_GATEWAY_URL fijado dentro de la sandbox, docker-agent toolsets imprimiendo 27 tipos, y ai/qwen3:4b respondiendo en Docker Model Runner sin key de provider fijada. La columna derecha lista seis afirmaciones. Cinco se reportan sin una prueba: un proxy MITM que re-firma HTTPS, libkrun como VMM, un arranque en decenas de milisegundos, una firma de kit verificada, y sbx policy approval ausente del help aunque un body 403 lo nombra. Un cuadro rosa marca la vía de fuga disputada.',
}, f => {
  f.kicker(20, 18, 'confirmado por un archivo de capture', { hue: 'teal' });
  f.kicker(336, 18, 'reportado, sin probar aquí', { hue: 'grey' });
  f.rule(320, 8, 320, 432, { dash: 'dashed' });
  [[confirmed, 20], [reported, 336]].forEach(([column, x]) => {
    column.forEach((item, index) => {
      f.box({ x, y: 30 + index * 50, w: 284, h: 42, hue: item.hue, title: item.title, sub: item.sub, titleSize: 12, dash: item.hue === 'grey' || item.hue === 'rose' ? 'dashed' : undefined });
    });
  });
});
