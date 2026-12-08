'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

const xOf = seconds => Math.round(60 + (seconds * 560) / 340);
const marks = [
  { n: 1, seconds: 6.3, text: '6.3 s: list_procedures en este Mac, ledger-arm64-O1, 33,872 bytes' },
  { n: 2, seconds: 64, text: 'unos 64 s: binary_overview en Linux x64 bajo WSL2, de los docs' },
  { n: 3, seconds: 163, text: 'unos 163 s: binary_overview en Windows x64, de los docs, el default de 60 s agotó el tiempo' },
];

module.exports = figure('fig-8-2', {
  height: 352,
  title: 'Dos plazos y tres primeras llamadas medidas',
  desc: 'Un eje en segundos de 0 a 340. Una barra gris de 0 a 60 s es el default del client de 60,000 ms en el SDK 2.3.1. Una barra gris discontinua de 0 a 240 s es la configuración del client que los docs usan como ejemplo. Una barra azul de 0 a 330 s es el deadline de arranque de rea de 330,000 ms. Tres marcas numeradas son primeras llamadas medidas: 6.3 s para list_procedures en este Mac sobre el ledger-arm64-O1 de 33,872 bytes, unos 64 s para un binary_overview en Linux x64 bajo WSL2 de los docs, y unos 163 s para un binary_overview en Windows x64 de los docs, donde el default de 60 s agotó el tiempo.',
}, f => {
  f.text(60, 44, 'default del client 60,000 ms (SDK 2.3.1)', { size: 11, hue: 'grey' });
  f.rect(xOf(0), 50, xOf(60) - xOf(0), 16, { fill: color('grey-fill'), stroke: color('grey-ink') });
  f.text(60, 94, 'config del client que los docs usan como ejemplo, 240,000 ms', { size: 11, hue: 'grey' });
  f.rect(xOf(0), 100, xOf(240) - xOf(0), 16, { fill: 'none', stroke: color('grey-ink'), dash: 'dashed' });
  f.text(60, 144, 'deadline de arranque de rea 330,000 ms, REA_GHIDRA_STARTUP_TIMEOUT_MS', { size: 11, hue: 'blue' });
  f.rect(xOf(0), 150, xOf(330) - xOf(0), 16, { fill: color('blue-fill'), stroke: color('blue-ink') });
  f.text(60, 194, 'primeras llamadas medidas con Ghidra detrás', { size: 11, hue: 'violet' });
  for (const mark of marks) {
    f.rule(xOf(mark.seconds), 219, xOf(mark.seconds), 236, { hue: 'violet', dash: 'dashed', width: 1.2 });
    f.step(xOf(mark.seconds), 210, mark.n, { hue: 'violet' });
  }
  f.rule(60, 236, 620, 236, { hue: 'ink' });
  for (const seconds of [0, 60, 120, 180, 240, 300]) {
    const x = xOf(seconds);
    f.rule(x, 232, x, 240, { hue: 'ink' });
    f.text(x, 254, `${seconds} s`, { size: 11, anchor: 'middle', hue: 'ink-soft' });
  }
  f.kicker(20, 282, 'primeras llamadas medidas');
  marks.forEach((mark, index) => {
    const y = 302 + index * 18;
    f.step(30, y - 4, mark.n, { hue: 'violet' });
    f.text(48, y, mark.text, { size: 11, serif: true });
  });
});