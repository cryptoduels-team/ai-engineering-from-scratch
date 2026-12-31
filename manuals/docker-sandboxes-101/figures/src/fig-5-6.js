'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

const left = 116;
const step = 100.8;
const cellX = turn => left + turn * step + 1;
const filesTurns = [
  ['list_directory', 'path .', 'olive'],
  ['answer', '1 file', 'violet'],
  ['shell', 'wc -l rechazado', 'olive'],
  ['read_file', 'README.md', 'olive'],
  ['answer', '1 line', 'violet'],
];

const evals = [
  { y: 300, name: ['Cuenta las líneas de', 'README.md'], calls: ['esperado: shell', 'actual: shell'], f1: '1.0', fail: false },
  { y: 342, name: ['Lista los archivos', 'del directorio de trabajo'], calls: ['esperado: list_directory', 'actual: list_directory, shell'], f1: '0.67', fail: true },
];

function cell(f, x, y, w, h, hue, title, sub, dash) {
  f.rect(x, y, w, h, { fill: color(`${hue}-fill`), stroke: color(`${hue}-ink`), dash });
  f.text(x + w / 2, y + 17, title, { size: 11, weight: 700, anchor: 'middle', hue: hue === 'rose' ? 'rose' : undefined });
  if (sub) f.text(x + w / 2, y + 32, sub, { size: 11, serif: true, hue: 'ink-soft', anchor: 'middle' });
}

module.exports = figure('fig-5-6', {
  height: 418,
  title: 'Dos runs en un eje de turnos, y dos puntajes de eval',
  desc: 'Arriba: tres sesiones en un eje de turnos de 0 a 4, una celda por respuesta del modelo. Las sesiones -1 y -2 son dos reproducciones de files.yaml y coinciden en cada turno: list_directory, una respuesta que nombra un archivo, una llamada shell con wc -l que fue rechazada, read_file de README.md y una respuesta de una línea. La sesión -3 es la run restringida de guarded.yaml y llama shell con echo m101-ok en el turno 0, la primera divergencia; sus turnos posteriores no se comparan. sessions diff reporta comportamiento idéntico para -1 contra -2 y sale con 1 con fail-on-divergence para -1 contra -3. Abajo: la eval de files.yaml. Count the lines of README.md esperaba y recibió una llamada shell, F1 1.0, relevance 1/1, size S. List the files in the working directory esperaba list_directory y recibió list_directory y shell, F1 0.67, relevance 1/1, size S.',
}, f => {
  f.kicker(20, 18, 'sessions diff, 21-sessions-diff.txt');
  for (let turn = 0; turn < 5; turn += 1) f.text(cellX(turn) + 49, 40, `turno ${turn}`, { size: 11, hue: 'ink-soft', anchor: 'middle' });

  const tracks = [{ y: 50, name: '-1' }, { y: 96, name: '-2' }];
  for (const track of tracks) {
    f.text(20, track.y + 25, `${track.name} files.yaml`, { size: 11, weight: 700 });
    filesTurns.forEach(([title, sub, hue], turn) => cell(f, cellX(turn), track.y, 98, 40, hue, title, sub));
  }
  f.text(20, 167, '-3 guarded', { size: 11, weight: 700 });
  cell(f, cellX(0), 142, 98, 40, 'rose', 'shell', 'echo m101-ok');
  cell(f, cellX(1), 142, 4 * step - 2, 40, 'grey', 'los turnos 1 a 5 no se comparan', 'aguas abajo de la divergencia', 'dashed');
  f.rect(left - 2, 46, step + 2, 140, { stroke: color('rose-ink'), dash: 'dashed' });
  f.text(left, 204, 'primera divergencia en el turno 0: list_directory contra shell', { size: 11, hue: 'rose' });
  f.text(20, 226, '-1 contra -2: Identical behaviour across all 5 turns, exit 0', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 242, '-1 contra -3: sessions diverged, exit 1 con --fail-on-divergence', { size: 11, serif: true, hue: 'ink-soft' });

  f.kicker(20, 274, 'eval de files.yaml, 22-eval-container-env.txt');
  const cols = [{ x: 20, w: 200, head: 'eval session' }, { x: 222, w: 190, head: 'llamadas a tools' }, { x: 414, w: 70, head: 'F1' }, { x: 486, w: 70, head: 'relevance' }, { x: 558, w: 62, head: 'size' }];
  for (const col of cols) f.text(col.x + 6, 294, col.head, { size: 11, hue: 'ink-soft' });
  for (const row of evals) {
    cols.forEach((col, index) => {
      const red = index === 2 && row.fail;
      f.rect(col.x, row.y, col.w, 40, { fill: color(red ? 'rose-fill' : 'paper'), stroke: color(red ? 'rose-ink' : 'panel-edge') });
    });
    row.name.forEach((line, index) => f.text(26, row.y + 16 + index * 15, line, { size: 11 }));
    row.calls.forEach((line, index) => f.text(228, row.y + 16 + index * 15, line, { size: 11, serif: true, hue: 'ink-soft' }));
    f.text(449, row.y + 24, row.f1, { size: 11, weight: 700, anchor: 'middle', hue: row.fail ? 'rose' : undefined });
    f.text(521, row.y + 24, '1/1', { size: 11, anchor: 'middle' });
    f.text(589, row.y + 24, 'S', { size: 11, anchor: 'middle' });
  }
  f.text(20, 406, 'Llamadas a herramientas: 83.3% de F1 medio (2 pruebas). Tamaño: 2/2. Relevancia: 2/2.', { size: 11, serif: true, hue: 'ink-soft' });
});
