'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');
const lane = require('../lib/swimlane.js');

const S = load(path.join(__dirname, '../../capture/lab/summary/multiagent-mac.json'));
const TASK = 'chain01';
const runs = S.patterns.map(p => {
  const r = S.lanes[`${TASK}|${p}`];
  if (!r) throw new Error(`fig-6-7c: no recorded run of ${TASK} for ${p}`);
  return r;
});
const tmax = Math.ceil(Math.max(...runs.map(r => Math.max(...r.events.map(e => e.t1)))) / 5) * 5;
const multi = runs.some(r => r.turn_calls.length > 1);
const body = runs.reduce((h, r) => h + lane.panelHeight(r), 0);
const height = 20 + body + 30 + (multi ? 44 : 28);

module.exports = figure('fig-6-7c', {
  height,
  title: `Una ejecución grabada de ${TASK} en cada patrón`,
  desc: `Cinco paneles swimlane, uno por patrón, para la tarea ${TASK} en Claude Haiku 5.5, en un eje de tiempo compartido de ${tmax} segundos. Cada carril es un agente, cada caja plum es una llamada al modelo, y cada triángulo es una llamada a herramienta. ${runs.map(r => `${lane.PATTERN_NAME[r.pattern]}: ${r.calls} llamadas al modelo, ${r.in} tokens de entrada, ${r.wall.toFixed(1)} s, ${r.passed ? 'pasa' : 'falla'}`).join('; ')}.`,
}, f => {
  let y = 12;
  runs.forEach((r, i) => {
    y += lane.panel(f, { x: 16, y, w: 608, run: r, tmax, beat: i + 1 });
  });
  f.beat(6);
  y += lane.axis(f, { x: 16, y: y - 4, w: 608, tmax, step: tmax > 20 ? 5 : 2 });
  lane.legend(f, { x: 16, y: y + 12, turns: multi });
});
