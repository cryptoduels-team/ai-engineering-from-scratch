'use strict';

const { figure } = require('../../../_shared/figkit.js');

const rows = [
  { y: 50, hue: 'teal', question: '¿matchea una regla deny?', ask: 'cualquier scope, cualquier source', style: 'fail', outHue: 'rose', out: 'Denied by local rule', detail: ['deny_kind: explicit · origin: local', 'rule: local:<uuid> · 09-check-deny.json'] },
  { y: 128, hue: 'grey', question: '¿governance de org activa?', ask: 'governance.active', style: 'reply', outHue: 'grey', dash: 'dashed', out: 'false en el host de capture', detail: ['si es true, solo reglas allow de org', 'las reglas allow local y del kit se desactivan'] },
  { y: 206, hue: 'teal', question: '¿matchea un allow de sandbox?', ask: 'scope sandbox:m101-policy', style: 'reply', outHue: 'indigo', out: 'allowed: true', detail: ['local <uuid> example.com [tcp]', '09-check-allowed.json'] },
  { y: 284, hue: 'teal', question: '¿allow global o de kit?', ask: 'local-policy, kit:<name>', style: 'reply', outHue: 'indigo', out: 'allowed: true', detail: ['default-ai-services api.anthropic.com:443', '03-policy-check-anthropic.json'] },
  { y: 362, hue: 'grey', question: 'nada matcheó', ask: 'default deny', style: 'fail', outHue: 'rose', out: 'No matching allow rule (default deny)', detail: ['deny_kind: implicit · 09-check-verbose.json', 'inside: Approval required for example.com:443'] },
];

module.exports = figure('fig-3-3', {
  height: 440,
  title: 'Cómo se decide una petición a example.com:443',
  desc: 'El autorizador recorre cinco preguntas para op(action=net:connect:tcp, resource=net:domain:example.com:443) en la sandbox m101-policy. Una regla deny que matchea termina en Denied by local rule con deny_kind explicit y rule local:<uuid>. La governance de organización estaba inactiva en el host de capture, y cuando está activa solo las reglas allow de organización otorgan acceso. Un allow con scope de sandbox o un allow global o de kit devuelve allowed true, como muestran los checks de example.com y api.anthropic.com. Cuando nada matchea, el resultado es No matching allow rule con deny_kind implicit, y la sandbox ve una petición de aprobación.',
}, f => {
  f.kicker(20, 18, 'la petición');
  f.text(20, 36, 'op(action=net:connect:tcp, resource=net:domain:example.com:443) · context sandbox:m101-policy', { size: 11 });
  rows.forEach((row, index) => {
    const ask = f.box({ x: 20, y: row.y, w: 250, h: 56, hue: row.hue, title: row.question, sub: row.ask });
    const out = f.box({ x: 300, y: row.y, w: 320, h: 56, hue: row.outHue, dash: row.dash, title: row.out, sub: row.detail, titleSize: 12 });
    f.arrow(ask.right(), [out.x - 1, ask.cy], { style: row.style });
    if (index < rows.length - 1) f.arrow([80, row.y + 56], [80, row.y + 77], { style: 'call', label: index === 0 ? 'no' : undefined, labelSize: 11 });
  });
});
