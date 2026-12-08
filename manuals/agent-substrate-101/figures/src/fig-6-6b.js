'use strict';

const fs = require('fs');
const path = require('path');
const { figure, color } = require('../../../_shared/figkit.js');

const lab = path.join(__dirname, '../../capture/lab/F-egress');
const kept = JSON.parse(fs.readFileSync(path.join(__dirname, '../../capture/lab/summary/network-x86.json'), 'utf8')).keepalive_after_rule_removal;
const reused = (dataplane, test) => {
  const run = kept[dataplane][test];
  return run.runs.codes.map((code, index) => ({ t: 2 * index - run.rule_removed_seconds_after_start, ok: code === '200' }));
};
const clock = text => {
  const [h, m, s] = text.split(':').map(Number);
  return h * 3600 + m * 60 + s;
};

function samples(dataplane) {
  const text = fs.readFileSync(path.join(lab, dataplane, '40-supplement.txt'), 'utf8');
  const partB = text.slice(text.indexOf('## B.'), text.indexOf('## C.'));
  const partC = text.slice(text.indexOf('## C.'));
  const removed = part => clock([...part.matchAll(/### \[([0-9:.]+)\] policy update f-main <- P1\.yaml/g)].pop()[1]);
  const rows = (part, pattern, ok) => {
    const zero = removed(part);
    return [...part.matchAll(pattern)].map(match => ({ t: clock(match[1]) - zero, ok: match[2] === ok }));
  };
  return {
    dns: rows(partC, /^(\d\d:\d\d:\d\d) dns=status: ([A-Z]+) http=/gm, 'NOERROR'),
    http: rows(partC, /^(\d\d:\d\d:\d\d) dns=status: [A-Z]+ http=(\d+)/gm, '200'),
    conn: rows(partB, /^(\d\d:\d\d:\d\d) dns=status: [A-Z]+ newconn_certs=(\d)/gm, '1'),
    h1: reused(dataplane, 'h1'),
    h2: reused(dataplane, 'h2'),
  };
}

const groups = [
  { name: 'Dataplane Envoy', data: samples('envoy'), responseEnd: 39 },
  { name: 'Dataplane agentgateway', data: samples('agentgateway'), responseEnd: 18 },
];
const FROM = -6;
const END = 40;
const X0 = 190;
const PER = 9.4;
const px = t => X0 + (t - FROM) * PER;
const first = points => points.find(point => !point.ok && point.t >= 0).t;
const lastServed = points => Math.max(...points.filter(point => point.ok).map(point => point.t));

module.exports = figure('fig-6-6b', {
  height: 490,
  title: 'Trabajo nuevo y conexiones abiertas tras quitar una regla',
  desc: `Dos grupos de siete tracks sobre un eje temporal de ${FROM} a ${END} segundos, donde cero es la eliminación de la regla. Cada punto es una muestra, cada unos 2 segundos. En el dataplane Envoy, la primera muestra tras la eliminación es un rechazo para un nuevo DNS lookup y para una nueva conexión pass-through. Las nuevas peticiones HTTP se sirven hasta los ${Math.round(lastServed(groups[0].data.http))} segundos y se rechazan desde los ${Math.round(first(groups[0].data.http))} segundos. Una petición en una conexión HTTP/1.1 reutilizada se rechaza desde los ${Math.round(first(groups[0].data.h1))} segundos, y en una conexión HTTP/2 reutilizada de una regla https desde los ${Math.round(first(groups[0].data.h2))} segundos. Una respuesta HTTP abierta corrió hasta que el servidor la terminó a los 39 segundos, y una conexión pass-through abierta sirvió una segunda petición a los 20 segundos. En el dataplane agentgateway, la primera muestra tras la eliminación es un rechazo para los tres tipos de trabajo nuevo y para la siguiente petición en ambas conexiones reutilizadas. Una respuesta HTTP abierta corrió hasta que el servidor la terminó a los 18 segundos, y una conexión pass-through abierta sirvió una segunda petición a los 20 segundos.`,
}, f => {
  const lastGroupBottom = 30 + groups.length * 204;
  groups.forEach((group, g) => {
    const top = 30 + g * 204;
    f.kicker(16, top, group.name);
    const tracks = [
      ['nuevo DNS lookup', group.data.dns],
      ['nueva petición HTTP', group.data.http],
      ['nueva conexión pass-through', group.data.conn],
      ['conexión HTTP/1.1 reusada', group.data.h1],
      ['HTTP/2 reusada, regla https', group.data.h2],
    ];
    tracks.forEach(([label, points], index) => {
      const y = top + 26 + index * 24;
      f.text(16, y + 4, label, { size: 11, serif: true, hue: 'ink-soft' });
      f.rule(px(FROM), y, px(END), y, { opacity: 0.35 });
      for (const point of points) {
        if (point.t < FROM || point.t > END) continue;
        f.dot(px(point.t), y, { hue: point.ok ? 'green' : 'rose', r: 3.2 });
      }
      const t = first(points);
      const immediate = points.filter(point => point.t >= 0)[0].t === t;
      f.text(immediate ? px(0) + 6 : px(t) - 5, y - 8, immediate ? 'rechazado en la 1ª muestra' : `rechazado desde ${Math.round(t)} s`, { size: 11, hue: 'rose', weight: 700 });
    });
    const open = [
      ['respuesta HTTP abierta', group.responseEnd, `el servidor la cortó a los ${group.responseEnd} s`],
      ['pass-through abierto', 20, '2ª petición a los 20 s'],
    ];
    open.forEach(([label, end, note], index) => {
      const y = top + 26 + (index + 5) * 24;
      f.text(16, y + 4, label, { size: 11, serif: true, hue: 'ink-soft' });
      f.rect(px(FROM), y - 5, (end - FROM) * PER, 10, { fill: color('green-fill'), stroke: color('green-ink') });
      f.dot(px(end), y, { hue: 'green', r: 3.2 });
      const inside = end > 30;
      f.text(px(end) + (inside ? 0 : 10), y + (inside ? -9 : 4), note, { size: 11, hue: 'green', anchor: inside ? 'end' : 'start' });
    });
  });
  f.rule(px(0), 22, px(0), lastGroupBottom, { hue: 'ink', dash: 'dashed' });
  f.text(px(0) + 6, 20, 'regla removida', { size: 11, hue: 'ink-soft' });
  const axis = lastGroupBottom;
  f.rule(px(FROM), axis, px(END), axis, { hue: 'ink' });
  for (let t = -5; t <= END; t += 5) {
    f.rule(px(t), axis, px(t), axis + 5, { hue: 'ink' });
    if (t % 10 === 0) f.text(px(t), axis + 18, String(t), { size: 11, anchor: 'middle', hue: 'ink-soft' });
  }
  f.text(16, axis + 18, 'segundos tras la eliminación', { size: 11, serif: true, hue: 'ink-soft' });
  f.dot(px(FROM) + 4, axis + 34, { hue: 'green', r: 3.2 });
  f.text(px(FROM) + 12, axis + 38, 'servido', { size: 11, serif: true, hue: 'ink-soft' });
  f.dot(px(FROM) + 74, axis + 34, { hue: 'rose', r: 3.2 });
  f.text(px(FROM) + 82, axis + 38, 'rechazado', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(px(FROM) + 150, axis + 38, 'barra: conexión abierta antes de quitar la regla', { size: 11, serif: true, hue: 'ink-soft' });
});
