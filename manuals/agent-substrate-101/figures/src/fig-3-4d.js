'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, load } = require('../../../_shared/chart.js');

const data = load(path.join(__dirname, '../../capture/lab/summary/validation-memory-x86.json'));
const fills = [
  { key: 'rand', name: 'todos bytes aleatorios', share: 'el tamaño de la memoria' },
  { key: 'mixed', name: 'mitad cero, mitad aleatorio', share: 'mitad de la memoria' },
  { key: 'zero', name: 'todos bytes cero', share: 'unos 4 MiB en ambos tamaños' },
];
const of = key => data.actors.filter(a => a.fill === key).sort((a, b) => a.x - b.x);
const one = value => value.toFixed(1);
const two = value => (Math.round(value * 100) / 100).toFixed(2);
const list = key => of(key).map(a => `${one(a.node_snapshot.mib)} MiB a ${a.x} MiB retenidos`).join(' y ');
const resumes = key => of(key).map(a => `${two(a.resume_node.seconds.median)} s`).join(' y ');

module.exports = figure('fig-3-4d', {
  height: 362,
  title: 'Tamaño del snapshot en el node contra memoria retenida, para tres tipos de memoria',
  desc: `MiB del snapshot en el node contra los MiB de memoria que retiene el actor, en el guest servidor x86 con gVisor, un actor por cada uno de seis templates. Todos bytes aleatorios: ${list('rand')}. Mitad cero y mitad aleatorio: ${list('mixed')}. Todos bytes cero: ${list('zero')}. Una línea discontinua marca un snapshot tan grande como la memoria retenida. El resume mediano desde el node, de diez para cada actor, es ${resumes('rand')} para aleatorio, ${resumes('mixed')} para mitad y mitad, y ${resumes('zero')} para cero.`,
}, f => {
  const c = chart(f, { x: 52, y: 40, w: 330, h: 270, xDomain: [0, 550], yDomain: [0, 550], xTicks: [0, 200, 500], yTicks: [0, 100, 200, 300, 400, 500], xFormat: v => String(v), xLabel: 'memoria que retiene el actor, MiB', yLabel: 'snapshot en el node, MiB' });
  f.rule(c.px(0), c.py(0), c.px(550), c.py(550), { hue: 'ink-soft', dash: 'dashed' });
  f.text(c.px(300), c.py(420), 'el tamaño iguala la memoria retenida', { size: 11, serif: true, hue: 'ink-soft', anchor: 'end' });

  const right = c.px(550) + 14;
  fills.forEach((fill, index) => {
    const actors = of(fill.key);
    c.series(actors.map(a => [a.x, a.node_snapshot.mib]), { hue: 'teal', dots: false, width: 1.4 });
    for (const a of actors) f.dot(c.px(a.x), c.py(a.node_snapshot.mib), { hue: 'teal', r: 3.2 });
    const low = actors[0];
    const high = actors[actors.length - 1];
    const y = [58, 168, 268][index];
    f.leader([right - 4, y + 4], [c.px(high.x) + 5, c.py(high.node_snapshot.mib)], { hue: 'teal' });
    f.text(right, y, fill.name, { size: 11.5, weight: 700, hue: 'teal' });
    f.text(right, y + 15, `${one(low.node_snapshot.mib)} y ${one(high.node_snapshot.mib)} MiB`, { size: 11, hue: 'teal' });
    f.text(right, y + 30, fill.share, { size: 11, serif: true, hue: 'ink-soft' });
    f.text(right, y + 45, `resume ${two(low.resume_node.seconds.median)} y ${two(high.resume_node.seconds.median)} s`, { size: 11, serif: true, hue: 'violet' });
  });

  f.dot(c.px(18), c.py(520), { hue: 'teal', r: 3.2 });
  f.text(c.px(18) + 9, c.py(520) + 4, 'un actor, una lectura de du', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(right, 342, 'resume: mediana de 10, desde el node', { size: 11, serif: true, hue: 'violet' });
});
