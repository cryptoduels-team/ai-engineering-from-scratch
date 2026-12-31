'use strict';

const fs = require('fs');
const path = require('path');
const { figure, color } = require('../../../_shared/figkit.js');
const { flat } = require('../../../_shared/forms.js');

const text = fs.readFileSync(path.join(__dirname, '../../capture/out/29-checkpoint-sqlite.txt'), 'utf8');
const arrayAfter = (heading, from = 0) => {
  const at = text.indexOf('[', text.indexOf(heading, from));
  return JSON.parse(text.slice(at, text.indexOf('\n]', at) + 2));
};
const rows = arrayAfter('checkpoints rows: thread_id, checkpoint_ns, type, step, source:').map(([thread, ns, type, step, source]) => ({ thread, type, step, source }));
const table = name => Number(new RegExp(`^${name}: (\\d+) rows`, 'm').exec(text)[1]);
const turn2 = arrayAfter('messages after turn 2:');
const turn3 = arrayAfter('## a new process opens the same file');
const humans = turn3.filter(line => line.startsWith('human: ')).map(line => line.slice(7));
// Los prompts del kit se grabaron en inglés; el español solo cambia la prosa de la figura.
const ASK_ES = { 'What is 2 + 3?': '¿Cuánto es 2 + 3?', 'What did I ask you?': '¿Qué te pregunté?', 'Remind me what my first question was.': 'Recuérdame mi primera pregunta.' };
const es = text => ASK_ES[text] || text;
const counts = [turn2.indexOf(turn2.filter(line => line.startsWith('human: '))[1]), turn2.length, turn3.length];
if (rows.length !== table('checkpoints')) throw new Error('fig-5-2: the listed rows and the row count disagree');

const turns = [];
for (const row of rows) {
  if (row.source === 'input') turns.push([]);
  turns[turns.length - 1].push(row);
}
const px = step => 80 + (step + 1) * 42;
const restart = (turns[1][turns[1].length - 1].step + turns[2][0].step) / 2;

module.exports = figure('fig-5-2', {
  height: 300,
  title: 'Tres turnos de un thread en el archivo SQLite',
  desc: `${rows.length} filas de la tabla de checkpoints de SqliteSaver para el thread ${rows[0].thread}, en un eje de steps desde ${rows[0].step} hasta ${rows[rows.length - 1].step}. ${turns.map((turn, i) => `Turno ${i + 1}, "${es(humans[i])}", tiene un checkpoint de entrada en el step ${turn[0].step} y checkpoints del loop en los steps ${turn.slice(1).map(r => r.step).join(', ')}, y deja ${counts[i]} mensajes en el estado`).join('. ')}. Entre el turno 2 y el turno 3 se cerró la conexión y un proceso nuevo abrió el mismo archivo. El archivo guarda ${table('checkpoints')} filas de checkpoint y ${table('writes')} filas de escrituras pendientes.`,
}, f => {
  f.kicker(20, 18, `thread ${rows[0].thread}, una fila por checkpoint`);
  turns.forEach((turn, i) => {
    const x1 = px(turn[0].step) - 19;
    const x2 = px(turn[turn.length - 1].step) + 19;
    f.beat(i + 1);
    f.rule(x1, 62, x2, 62, { hue: 'violet' });
    f.rule(x1, 58, x1, 66, { hue: 'violet' });
    f.rule(x2, 58, x2, 66, { hue: 'violet' });
    f.text(x1 + 6, 38, `turno ${i + 1}`, { size: 11, hue: 'violet', weight: 700 });
    f.text(x1 + 6, 52, es(humans[i]), { size: 11, serif: true, hue: 'violet' });
    turn.forEach(row => {
      const hue = row.source === 'input' ? 'amber' : 'teal';
      f.rect(px(row.step) - 19, 82, 38, 34, { fill: color(`${hue}-fill`), stroke: color(`${hue}-ink`), strokeWidth: 1.3 });
      f.text(px(row.step), 104, row.source, { size: 11, anchor: 'middle', hue });
      f.rule(px(row.step), 116, px(row.step), 150, { hue: 'ink-mute', opacity: 0.5 });
    });
    f.text((x1 + x2) / 2, 210, `${counts[i]} mensajes`, { size: 11, anchor: 'middle', hue: 'teal', weight: 700 });
    f.text((x1 + x2) / 2, 224, 'en el estado después', { size: 11, serif: true, anchor: 'middle', hue: 'ink-soft' });
  });
  f.beat(0);
  f.rule(px(rows[0].step) - 20, 150, px(rows[rows.length - 1].step) + 20, 150, { hue: 'ink' });
  for (const row of rows) {
    f.rule(px(row.step), 150, px(row.step), 155, { hue: 'ink' });
    f.text(px(row.step), 170, String(row.step), { size: 11, anchor: 'middle', hue: 'ink-soft' });
  }
  f.text(px(rows[0].step) - 20, 188, 'metadata.step', { size: 11, serif: true, hue: 'ink-soft' });
  f.rule(px(restart), 66, px(restart), 236, { hue: 'grey', dash: 'dashed' });
  f.text(px(restart) + 6, 252, 'conexión cerrada, un', { size: 11, serif: true, hue: 'grey' });
  f.text(px(restart) + 6, 266, 'proceso nuevo abre el archivo', { size: 11, serif: true, hue: 'grey' });

  const db = flat.cylinder(f, 584, 74, 'teal', { w: 48, h: 60 });
  f.text(584, db.y + db.h + 18, 'checkpoints.db', { size: 11, weight: 700, anchor: 'middle', hue: 'teal' });
  f.text(584, db.y + db.h + 34, `checkpoints ${table('checkpoints')}`, { size: 11, anchor: 'middle', hue: 'ink-soft' });
  f.text(584, db.y + db.h + 50, `writes ${table('writes')}`, { size: 11, anchor: 'middle', hue: 'ink-soft' });

  const legend = [['amber', 'input', 'el mensaje nuevo entra'], ['teal', 'loop', 'guardado después de un step']];
  legend.forEach(([hue, mark, name], i) => {
    const y = 252 + i * 20;
    f.rect(20, y - 12, 40, 16, { fill: color(`${hue}-fill`), stroke: color(`${hue}-ink`) });
    f.text(40, y, mark, { size: 11, anchor: 'middle', hue });
    f.text(68, y, name, { size: 11, serif: true, hue: 'ink-soft' });
  });
});
