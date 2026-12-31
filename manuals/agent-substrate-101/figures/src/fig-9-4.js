'use strict';

const path = require('path');
const { figure, color } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const cases = load(path.join(__dirname, '../../capture/lab/summary/demos-x86.json')).failure_drill;
const names = ['worker pod borrado', 'snapshot local borrado', 'el proceso sale', 'sobre su límite de memoria', 'el pool está lleno', 'Postgres fuera 30 s'];
const fixes = ['revert', 'revert', 'suspend, luego revert', 'revert', 'suspend otro actor', 'Postgres de vuelta'];
const two = value => value.toFixed(2);
const X0 = 218;
const PER_SECOND = 24;
const FIX_X = 368;
const OK_X = 552;

module.exports = figure('fig-9-4', {
  height: 330,
  title: 'Seis fallos del drill, del síntoma a la primera buena respuesta',
  desc: `Seis filas, una por cada fallo del drill en el segundo guest x86 server. Cada fila muestra el tiempo y el código de estado de la primera petición fallida como una barra rosa, el arreglo que corrimos con su tiempo, y el tiempo de la primera petición que devolvió 200 tras el arreglo. ${cases.map((c, i) => `${names[i]}: ${c.symptoms[0].http} en ${two(c.symptoms[0].seconds)} s, arreglo ${fixes[i]} en ${c.fix_seconds} s, luego 200 en ${two(c.recoveries[0].seconds)} s`).join('. ')}.`,
}, f => {
  f.kicker(16, 28, 'fallo');
  f.kicker(X0, 28, 'petición fallida', { hue: 'rose' });
  f.kicker(FIX_X, 28, 'arreglo', { hue: 'blue' });
  f.kicker(OK_X, 28, 'primer 200', { hue: 'green' });
  cases.forEach((item, index) => {
    const y = 48 + index * 44;
    const symptom = item.symptoms[0];
    const recover = item.recoveries[0];
    f.rule(16, y - 8, 624, y - 8, { hue: 'ink-mute', opacity: 0.25 });
    f.text(16, y + 12, `${item.n}  ${names[index]}`, { size: 12, weight: 700 });
    f.rect(X0, y + 2, Math.max(3, symptom.seconds * PER_SECOND), 12, { fill: color('rose-fill'), stroke: color('rose-ink') });
    f.text(X0, y + 28, `${symptom.http} en ${two(symptom.seconds)} s`, { size: 11, hue: 'rose' });
    f.text(FIX_X, y + 12, fixes[index], { size: 11.5, weight: 700, hue: 'blue' });
    f.text(FIX_X, y + 28, `${item.fix_seconds.toFixed(1)} s`, { size: 11, serif: true, hue: 'ink-soft' });
    f.dot(OK_X + 4, y + 8, { hue: 'green', r: 3.5 });
    f.text(OK_X + 14, y + 12, `${two(recover.seconds)} s`, { size: 12, weight: 700, hue: 'green' });
  });
  const base = 48 + cases.length * 44;
  f.rule(16, base - 8, 624, base - 8, { hue: 'ink-mute', opacity: 0.25 });
  f.text(X0, base + 10, 'el largo de la barra es el tiempo hasta la respuesta fallida, 0 a 5 s', { size: 11, serif: true, hue: 'ink-soft' });
});
