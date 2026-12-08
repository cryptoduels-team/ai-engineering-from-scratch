'use strict';

const { figure } = require('../../../_shared/figkit.js');

const NODE = 121.69;
const parts = [
  { gb: 36.77, hue: 'blue', title: 'proceso del entrenador', sub: '36.8 GB' },
  { gb: 2.73 + 1.33, hue: 'violet', title: 'motor', sub: '4.1 GB' },
  { gb: 115.86 - 36.77 - 2.73 - 1.33, hue: 'grey', title: 'el resto de la memoria usada', sub: '75.0 GB' },
  { gb: NODE - 115.86, hue: 'green', title: 'libre', sub: '5.8 GB' },
];

module.exports = figure('fig-2-3', {
  height: 300,
  title: 'Ray lee una memoria para todo el GB10',
  desc: 'La memoria que Ray leyó cuando detuvo el primer run de 4B, como una barra de 121.69 GB. El proceso del entrenador usó 36.77 GB y los procesos del motor 4.06 GB. El resto de los 115.86 GB en uso no aparecía en la lista de procesos. Nuestra lectura es que la mayor parte son asignaciones de GPU. 5.83 GB estaba libre.',
}, f => {
  const x0 = 20;
  const w = 600;
  const scale = w / NODE;
  let x = x0;
  f.kicker(20, 30, 'memoria del nodo cuando Ray detuvo el entrenador, 121.7 GB');
  parts.forEach((p, i) => {
    const pw = p.gb * scale;
    f.rect(x, 48, pw, 56, { hue: p.hue, dash: p.hue === 'green' ? 'dashed' : undefined });
    const labelY = i % 2 ? 154 : 132;
    f.leader([x + pw / 2, 104], [x + pw / 2, labelY - 13]);
    f.text(Math.min(Math.max(x + pw / 2, 70), 570), labelY, `${p.title}, ${p.sub}`, { size: 11.5, anchor: 'middle', hue: p.hue === 'grey' ? 'ink-soft' : p.hue });
    x += pw;
  });
  const limit = x0 + 0.95 * NODE * scale;
  f.line(limit, 40, limit, 112, { style: 'fail', head: false, packet: false });
  f.text(limit - 4, 40, 'kill sobre el 95 %', { size: 11, anchor: 'end', hue: 'rose' });
  f.text(20, 210, 'En un GB10 la GPU y la CPU comparten esta memoria.', { size: 12, serif: true });
  f.text(20, 234, 'Asignaciones de GPU cuentan como memoria usada; el kill de Ray es real.', { size: 12, serif: true });
  f.text(20, 270, 'Los tamaños de proceso son la memoria residente que Ray listó para sus principales procesos.', { size: 11, serif: true, hue: 'ink-soft' });
});