'use strict';

const path = require('path');
const { figure, color } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const S = load(path.join(__dirname, '../../capture/lab/bench/summary-mac.json'));
const SP = S.sampling;
const subset = S.main.subset;
const mixed = new Set(SP.mixed);
const seeds = Object.keys(SP.seeds).sort();
const ROWS = [
  ...SP.greedy.plain.map((r, i) => ({ label: `greedy, run ${i + 1}`, tasks: r, hue: 'violet', group: 'plain loop, temperature 0, seed 42' })),
  ...SP.greedy.deep_agent.map((r, i) => ({ label: `greedy, run ${i + 1}`, tasks: r, hue: 'blue', group: 'deep agent, temperature 0, seed 42' })),
  ...seeds.map(k => ({ label: `seed ${k.split('-s')[1]}`, tasks: SP.seeds[k].tasks, hue: 'violet', group: 'plain loop, temperature 0.7' })),
];
const X0 = 160;
const SQ = 12;
const RH = 18;
const Y0 = 62;
const FAMS = ['chain', 'sql', 'r', 'files', 'multi'];
const famName = { chain: 'chain', sql: 'sql', r: 'retrieval', files: 'files', multi: 'multiturn' };
const colX = t => X0 + subset.indexOf(t) * (SQ + 1) + FAMS.findIndex(p => t.startsWith(p)) * 6;
const count = r => subset.filter(t => r.tasks[t]).length;

module.exports = figure('fig-r-11', {
  height: Y0 + 9 * RH + 3 * 22 + 50,
  title: 'Tres ejecuciones greedy se repiten, tres con muestreo no',
  desc: `Una cuadrícula de las 30 tareas del subconjunto para Qwen3 4B en el Mac. El bucle plano y el deep agent corrieron tres veces cada uno a temperature 0 y seed 42, y cada ejecución dio el mismo resultado en cada tarea, con los mismos tokens y llamadas a herramienta: ${count(ROWS[0])} y ${count(ROWS[3])} de 30. El bucle plano a temperature 0.7 con seeds 1, 2 y 3 pasó ${seeds.map(k => SP.seeds[k].pass).join(', ')} de 30, y ${SP.mixed.length} tareas cambiaron de resultado entre seeds: ${SP.mixed.join(', ')}.`,
}, f => {
  f.kicker(20, 22, 'Qwen3 4B, 30 tareas del subconjunto');
  f.kicker(620, 22, 'aprobaciones', { anchor: 'end' });
  FAMS.forEach(p => {
    const ts = subset.filter(t => t.startsWith(p));
    const a = colX(ts[0]);
    const b = colX(ts[ts.length - 1]) + SQ - 1;
    f.text((a + b) / 2, 44, famName[p], { size: 11, anchor: 'middle', hue: 'ink-soft' });
    f.rule(a, 50, b, 50, { hue: 'ink-mute' });
  });
  let y = Y0;
  let group = null;
  ROWS.forEach((r, i) => {
    if (r.group !== group) {
      group = r.group;
      y += 6;
      f.beat(Math.floor(i / 3) + 1);
      f.text(20, y + 8, group, { size: 11, weight: 700, hue: r.hue });
      y += 16;
    }
    f.text(28, y + 10, r.label, { size: 11, hue: 'ink-soft' });
    subset.forEach(t => f.rect(colX(t), y, SQ - 2, RH - 5, { fill: color(r.tasks[t] ? `${r.hue}-ink` : 'rose-ink'), stroke: 'none' }));
    f.text(620, y + 10, `${count(r)}/30`, { size: 11, hue: 'ink', anchor: 'end', weight: 700 });
    y += RH;
  });
  f.beat(0);
  subset.filter(t => mixed.has(t)).forEach(t => {
    f.path(`M${colX(t) + (SQ - 2) / 2} ${y + 10} L${colX(t) + (SQ - 2) / 2 - 4} ${y + 17} L${colX(t) + (SQ - 2) / 2 + 4} ${y + 17} Z`, { hue: 'amber', head: false, width: 1.4, packet: false });
  });
  f.text(20, y + 34, `marcas ámbar: las ${mixed.size} tareas cuyo resultado cambió entre seeds`, { size: 11, serif: true, hue: 'amber' });
});
