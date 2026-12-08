'use strict';

const { figure } = require('../../../_shared/figkit.js');

const calls = [
  { title: 'list_procedures', sub: '6,349 ms', evidence: 'ev_3c6350b2', found: '13 procedimientos' },
  { title: 'list_strings', sub: '6 ms', evidence: 'ev_ad37f574', found: '39 strings, de F a A' },
  { title: 'analyze_function', sub: '_grade, 16 ms', evidence: 'ev_41e8ca1c', found: '15 instrucciones' },
  { title: 'analyze_function', sub: '_grade_label, 18 ms', evidence: 'ev_b201cfd0', found: 'nombra _labels' },
];

module.exports = figure('fig-8-3', {
  height: 378,
  title: 'De una pregunta a un ledger',
  desc: 'Un flujo leído de arriba abajo. La pregunta en ciruelo: qué imprime ledger para un score de 95, y de dónde sale la letra. Cuatro llamadas MCP en índigo: list_procedures en 6,349 ms, list_strings en 6 ms, analyze_function sobre _grade en 16 ms y analyze_function sobre _grade_label en 18 ms. Cuatro registros Evidence en verde azulado: ev_3c6350b2 con 13 procedimientos, ev_ad37f574 con 39 strings de F a A, ev_41e8ca1c con 15 instrucciones y ningún caller, y ev_b201cfd0 que nombra _labels y DAT_1000007e8. Un ledger ámbar con una fila por claim: observed 5, derived 2, inferred 1, unknown 1, refused 1. La respuesta en gris queda unknown hasta que read_bytes corra en 0x1000007d0 y 0x1000007e8.',
}, f => {
  const question = f.box({ x: 20, y: 14, w: 600, h: 44, hue: 'plum', title: 'la pregunta', sub: '¿qué imprime ledger para un score de 95, y de dónde sale la letra?' });
  calls.forEach((call, index) => {
    const x = 20 + index * 150;
    const cx = x + 73;
    f.arrow(question.bottom(), [cx, 89], { style: 'call' });
    f.box({ x, y: 90, w: 146, h: 44, hue: 'indigo', title: call.title, sub: call.sub, titleSize: 11 });
    f.arrow([cx, 134], [cx, 165], { style: 'reply' });
    f.box({ x, y: 166, w: 146, h: 44, hue: 'teal', title: call.evidence, sub: call.found, titleSize: 11 });
    f.arrow([cx, 210], [cx, 243], { style: 'write' });
  });
  const ledger = f.box({ x: 20, y: 244, w: 600, h: 44, hue: 'amber', title: 'el ledger, una fila por claim', sub: 'observed 5, derived 2, inferred 1, unknown 1, refused 1' });
  f.arrow(ledger.bottom(), [320, 319], { style: 'reply', label: 'respuesta por ahora' });
  f.box({ x: 20, y: 320, w: 600, h: 44, hue: 'grey', dash: 'dashed', title: 'la respuesta', sub: 'unknown hasta read_bytes en 0x1000007d0 y 0x1000007e8' });
});