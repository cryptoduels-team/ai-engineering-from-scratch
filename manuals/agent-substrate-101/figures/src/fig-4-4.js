'use strict';

const fs = require('fs');
const path = require('path');
const { figure, color } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const lab = path.join(__dirname, '../../capture/lab');
const data = load(path.join(lab, 'summary/parking-x86.json'));
const trace = Object.fromEntries(data.parking_trace.map(row => [row.event, row]));
const seconds = event => Number(trace[event].fields[1]);
const freed = (Date.parse(trace['suspend-p1-done'].t) - Date.parse(trace['p3-request-start'].t)) / 1000;
const run = data.load_run;
const refused = fs.readFileSync(path.join(lab, 'I-capacity/01-unplanned-full-pool-503.tsv'), 'utf8').trim().split('\n')
  .map(line => line.split('\t')).filter(cells => cells[3] === '503').map(cells => Number(cells[4]));
refused.push(seconds('p3-no-free-worker'));
const free = [seconds('p1'), seconds('p2')];
const served = seconds('p3-served-after-park');

const X0 = 170;
const PER_SECOND = 74;
const BUDGET = 5;
const AXIS = 252;
const x = s => X0 + s * PER_SECOND;
const two = s => s.toFixed(2);

module.exports = figure('fig-4-4', {
  height: 300,
  title: 'Peticiones a un pool lleno contra el budget de parking de 5 segundos',
  desc: `Cuatro filas en un eje temporal de 0 a 6 segundos, con una línea discontinua en el budget de parking de 5 segundos. Dos peticiones a un pool con un worker libre regresan 200 en ${two(Math.min(...free))} y ${two(Math.max(...free))} segundos. ${refused.length} peticiones a un pool lleno esperan cada una de ${two(Math.min(...refused))} a ${two(Math.max(...refused))} segundos y regresan 503. Una petición parqueada regresa 200 en ${two(served)} segundos, porque un worker se volvió libre a los ${two(freed)} segundos de su espera. En una run de carga de ${run.seconds} segundos, se sirvieron ${run.ok} de ${run.requests} peticiones, en ${two(run.ok_average_seconds)} segundos de promedio y ${two(run.ok_slowest_seconds)} segundos la más lenta.`,
}, f => {
  const rows = [
    { name: 'worker libre', note: 'p1 y p2, sin espera', hue: 'green', end: Math.max(...free), dots: free, label: `200 en ${two(Math.min(...free))} y ${two(Math.max(...free))} s` },
    { name: 'pool lleno', note: `${refused.length} peticiones, sin worker`, hue: 'rose', end: Math.max(...refused), dots: refused, label: `503 en ${two(Math.min(...refused))} a ${two(Math.max(...refused))} s`, above: true },
    { name: 'pool lleno', note: 'p3, luego p1 suspende', hue: 'green', end: served, dots: [served], label: `200 en ${two(served)} s`, mark: freed },
    { name: 'run de carga, 30 s', note: `${run.ok} de ${run.requests} servidas`, hue: 'green', end: run.ok_slowest_seconds, dots: [run.ok_slowest_seconds], label: `la más lenta ${two(run.ok_slowest_seconds)} s`, average: run.ok_average_seconds, light: true },
  ];
  for (let s = 1; s <= 6; s += 1) f.rule(x(s), 34, x(s), AXIS, { hue: 'ink-mute', opacity: 0.2 });
  f.rule(x(BUDGET), 26, x(BUDGET), AXIS, { hue: 'amber', dash: 'dashed', width: 1.4 });
  f.text(x(BUDGET) - 6, 22, 'budget de parking 5 s', { size: 11, hue: 'amber', anchor: 'end', weight: 700 });
  rows.forEach((row, index) => {
    const y = 48 + index * 52;
    f.text(20, y + 8, row.name, { size: 12, weight: 700 });
    f.text(20, y + 24, row.note, { size: 11, serif: true, hue: 'ink-soft' });
    f.rect(x(0), y, row.end * PER_SECOND, 16, { fill: color(`${row.hue}-fill`), stroke: color(`${row.hue}-ink`), dash: row.light ? 'dashed' : undefined });
    for (const s of row.dots) f.dot(x(s), y + 8, { hue: row.hue, r: 3.2 });
    if (row.above) f.text(x(BUDGET) - 8, y - 6, row.label, { size: 11.5, hue: row.hue, weight: 700, anchor: 'end', knock: true });
    else f.text(x(row.end) + 10, y + 12, row.label, { size: 11.5, hue: row.hue, weight: 700, knock: true });
    if (row.mark) {
      f.rule(x(row.mark), y - 5, x(row.mark), y + 21, { hue: 'violet', width: 1.6 });
      f.text(x(row.mark), y + 34, `worker libre a los ${two(row.mark)} s, respuesta ${two(row.end - row.mark)} s después`, { size: 11, hue: 'violet', anchor: 'middle', knock: true });
    }
    if (row.average) {
      f.rule(x(row.average), y - 5, x(row.average), y + 21, { hue: 'green', width: 1.6 });
      f.text(x(row.average) + 6, y + 34, `promedio ${two(row.average)} s`, { size: 11, hue: 'green', knock: true });
    }
  });
  f.rule(x(0), 34, x(0), AXIS, { hue: 'ink' });
  f.rule(x(0), AXIS, x(6), AXIS, { hue: 'ink' });
  for (let s = 0; s <= 6; s += 1) {
    f.rule(x(s), AXIS, x(s), AXIS + 5, { hue: 'ink' });
    f.text(x(s), AXIS + 18, String(s), { size: 11, anchor: 'middle', hue: 'ink-soft' });
  }
  f.text(x(3), AXIS + 38, 'segundos del inicio de la petición a su respuesta', { size: 11.5, serif: true, hue: 'ink-soft', anchor: 'middle' });
});
