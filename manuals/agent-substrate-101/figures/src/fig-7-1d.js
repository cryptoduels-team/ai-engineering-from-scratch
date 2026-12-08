'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, load } = require('../../../_shared/chart.js');

const data = load(path.join(__dirname, '../../capture/lab/summary/kagent-model-x86.json'));
const groups = [
  { key: 'A-3b', name: '3b, una session' },
  { key: 'C-3b-first', name: '3b, nuevo' },
  { key: 'A-1p5b', name: '1.5b, una session' },
  { key: 'C-1p5b-first', name: '1.5b, nuevo' },
];
const GAP = 1.4;
const TOP = 22;
const BAR = 6.4;
const one = value => `${value.toFixed(1)} s`;
const stuck = data.turn_that_did_not_end;
const total = groups.reduce((sum, group) => sum + data.runs[group.key].length, 0);
const clean = groups.reduce((sum, group) => sum + data.series[group.key].clean, 0);
const share = data.series['A-3b'].model_share.median;
const overhead = data.series['A-3b'].resume_seconds.median + data.series['A-3b'].suspend_seconds.median;

let cursor = 0.6;
for (const group of groups) {
  group.from = cursor;
  group.turns = data.runs[group.key].map((turn, index) => ({ ...turn, at: cursor + index + 0.5 }));
  cursor += group.turns.length + GAP;
}
const span = cursor - GAP + 0.6;

module.exports = figure('fig-7-1d', {
  height: 372,
  title: 'Cada turno de kagent con un modelo real pequeño en CPU',
  desc: `Los ${total} turnos de la run de kagent con un modelo open pequeño en CPU, una barra cada uno, en el orden de la run. La parte ciruela de una barra es el tiempo de las peticiones al modelo y la parte ámbar es el resto del turno, que retiene el resume y el suspend. Con el modelo 3b, un turno en una session tomó una mediana de ${one(data.series['A-3b'].wall_seconds.median)} y el modelo fue el ${Math.round(share * 100)} por ciento de él. Con el modelo 1.5b la mediana fue ${one(data.series['A-1p5b'].wall_seconds.median)}. ${clean} turnos fueron limpios. Un turno con el modelo 1.5b no terminó: el client se rindió tras ${Math.round(stuck.client_seconds)} segundos, y el siguiente turno esperó ${Math.round(stuck.next_turn_wall_seconds)} segundos detrás de él.`,
}, f => {
  const c = chart(f, { x: 56, y: 62, w: 560, h: 222, xDomain: [0, span], yDomain: [0, TOP], yTicks: [0, 5, 10, 15, 20], yLabel: 'segundos de cada turno en el client' });
  f.kicker(56, 22, 'peticiones al modelo', { hue: 'plum' });
  f.kicker(206, 22, 'el resto del turno', { hue: 'amber' });
  f.kicker(616, 22, 'sin respuesta, o esperó', { hue: 'rose', anchor: 'end' });
  groups.forEach((group, index) => {
    const left = c.px(group.from);
    const right = c.px(group.from + group.turns.length);
    const stats = data.series[group.key];
    const divider = left - c.px(GAP / 2) + c.px(0);
    if (index) f.rule(divider, 62, divider, 284, { hue: 'ink-mute', dash: 'dashed', opacity: 0.6 });
    for (const turn of group.turns) {
      const x = c.px(turn.at) - BAR / 2;
      if (!turn.clean) {
        const top = c.py(TOP);
        f.rect(x, top, BAR, c.py(0) - top, { hue: 'rose' });
        f.hatchRect(x, top, BAR, c.py(0) - top);
        continue;
      }
      const model = c.py(turn.model_seconds);
      const wall = c.py(turn.wall_seconds);
      f.rect(x, model, BAR, c.py(0) - model, { hue: 'plum' });
      f.rect(x, wall, BAR, model - wall, { hue: 'amber' });
    }
    if (stats.clean === stats.n) {
      const my = c.py(stats.wall_seconds.median);
      f.rule(left - 2, my, right + 2, my, { hue: 'ink', width: 1.2 });
      f.text((left + right) / 2, c.py(20.6), one(stats.wall_seconds.median), { size: 12, weight: 700, anchor: 'middle', knock: true });
    }
    f.text((left + right) / 2, 302, group.name, { size: 11, anchor: 'middle' });
    f.text((left + right) / 2, 317, `${stats.clean} de ${stats.n} limpios`, { size: 11, anchor: 'middle', serif: true, hue: 'ink-soft' });
  });
  const last = groups[3];
  const lost = last.turns.find(turn => !turn.completed);
  const waited = last.turns.find(turn => turn.completed && !turn.clean);
  f.text(616, 52, `${Math.round(lost.wall_seconds)} s sin respuesta, luego ${Math.round(waited.wall_seconds)} s`, { size: 11, anchor: 'end', hue: 'rose' });
  f.text(56, 344, `una barra: un turno, en orden de run. línea negra: la mediana de una serie sin turno fallido.`, { size: 11, serif: true, hue: 'ink-soft' });
  f.text(56, 359, `resume más suspend: unos ${overhead.toFixed(1)} s de cada turno. qwen2.5 en 12 CPUs, sin GPU.`, { size: 11, serif: true, hue: 'ink-soft' });
});
