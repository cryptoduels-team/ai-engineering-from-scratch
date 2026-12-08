'use strict';

const { figure } = require('../../../_shared/figkit.js');

function lane(f, y, label) {
  f.kicker(20, y + 15, label);
}

function step(f, x, y, n) {
  f.rect(x, y, 100, 22, { hue: 'plum' });
  f.text(x + 50, y + 15, `paso ${n}`, { size: 11, anchor: 'middle' });
}

module.exports = figure('fig-2-4', {
  height: 262,
  title: 'Los mismos tres pasos de decode sin overlap y con overlap',
  desc: 'Dos líneas de tiempo con un carril de GPU y uno de CPU. Sin overlap, cada paso de GPU va seguido de un hueco rayado mientras la CPU procesa sus resultados, y tres pasos terminan en 500. Con overlap, la GPU corre los pasos seguidos mientras la CPU procesa el paso anterior debajo del siguiente, y ambos carriles terminan tres pasos en 420.',
}, f => {
  f.kicker(80, 22, 'sin overlap: event_loop_normal');
  lane(f, 32, 'GPU');
  lane(f, 64, 'CPU');
  f.kicker(80, 140, 'con overlap: event_loop_overlap');
  lane(f, 150, 'GPU');
  lane(f, 182, 'CPU');
  f.arrow([80, 246], [600, 246], { style: 'call' });
  f.text(608, 250, 't', { size: 11, hue: 'ink-soft' });

  for (let i = 0; i < 3; i += 1) {
    const x = 80 + i * 140;
    f.beat(i + 1);
    step(f, x, 32, i + 1);
    f.rect(x + 100, 64, 40, 22, { hue: 'blue' });
    if (i < 2) f.hatchRect(x + 100, 32, 40, 22);
  }
  f.beat(4);
  f.text(510, 48, 'tres pasos en 500', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(200, 112, 'la GPU espera a la CPU', { size: 11, serif: true, hue: 'ink-soft' });

  for (let i = 0; i < 3; i += 1) {
    f.beat(5 + i);
    step(f, 80 + i * 100, 150, i + 1);
    f.rect(180 + i * 100, 182, 40, 22, { hue: 'blue' });
  }
  f.beat(8);
  f.text(430, 166, 'tres pasos en 420', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(200, 222, 'la CPU procesa el paso N debajo del paso N+1', { size: 11, serif: true, hue: 'ink-soft' });
});