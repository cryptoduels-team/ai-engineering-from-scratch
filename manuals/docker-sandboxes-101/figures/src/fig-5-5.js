'use strict';

const { figure } = require('../../../_shared/figkit.js');

const rows = [
  { y: 50, hue: 'olive', question: 'hook preempt_yolo', ask: 'log-hook.sh, en cada llamada', style: 'reply', outHue: 'grey', out: 'allow, solo como consejo', detail: ['pre_tool_use_pre_yolo, allowed: true', 'un deny o ask aquí cortaría la llamada'], next: 'sigue' },
  { y: 122, hue: 'teal', question: '¿matchea un patrón deny?', ask: 'shell:cmd=rm*', style: 'fail', outHue: 'rose', out: 'rm -rf work/m101-nothing', detail: ['Tool \'shell\' is denied by', 'permissions configuration.'], next: 'no' },
  { y: 194, hue: 'teal', question: '¿matchea un patrón allow?', ask: 'shell:cmd=echo*', style: 'effect', outHue: 'olive', out: 'echo m101-ok corre', detail: ['result m101-ok en ambos modos'], next: 'no' },
  { y: 266, hue: 'teal', question: '¿matchea un patrón ask?', ask: 'guarded.yaml no tiene ninguno', next: 'no' },
  { y: 338, hue: 'amber', question: 'safety mode en la etiqueta', ask: 'pwd tiene la etiqueta safe', style: 'effect', outHue: 'olive', out: 'restricted: pwd corre', detail: ['result $CAPTURE'], next: 'strict' },
  { y: 410, hue: 'amber', question: 'strict: pregunta al usuario', ask: 'hooks default primero, aquí ninguno', style: 'fail', outHue: 'rose', out: 'sin terminal bajo --exec', detail: ['"The user rejected the tool call."'] },
];

module.exports = figure('fig-5-5', {
  height: 482,
  title: 'Tres llamadas shell por el orden de aprobación',
  desc: 'El orden de aprobación para las llamadas shell de guarded.yaml, de arriba hacia abajo. El hook preempt_yolo log-hook.sh corre en cada llamada y devuelve allow, que es solo un consejo. Un patrón deny shell:cmd=rm* bloquea rm -rf work/m101-nothing con Tool shell is denied by permissions configuration. Un patrón allow shell:cmd=echo* corre echo m101-ok en ambos modos. El archivo no tiene patrones ask. El safety mode decide luego pwd, que lleva la etiqueta safe: restricted lo corre e imprime el directorio de captura, y strict pregunta al usuario, lo que bajo exec sin terminal termina en The user rejected the tool call.',
}, f => {
  f.kicker(20, 18, 'llamadas shell de guarded.yaml, --safety strict y restricted');
  f.kicker(20, 36, '20-strict.ndjson, 20-restricted.ndjson');
  rows.forEach((row, index) => {
    const ask = f.box({ x: 20, y: row.y, w: 250, h: 52, hue: row.hue, title: row.question, sub: row.ask, titleSize: 12 });
    if (row.out) {
      const out = f.box({ x: 300, y: row.y, w: 320, h: 52, hue: row.outHue, title: row.out, sub: row.detail, titleSize: 12 });
      f.arrow(ask.right(), [out.x - 1, ask.cy], { style: row.style });
    }
    if (index < rows.length - 1) f.arrow([80, row.y + 52], [80, row.y + 71], { style: 'call', label: row.next, labelSize: 11 });
  });
});
