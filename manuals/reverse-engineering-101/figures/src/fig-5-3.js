'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-5-3', {
  height: 262,
  title: 'Tres listas vacías y lo que cada una prueba',
  desc: 'Tres columnas. A: el dossier de _percent_change reporta callees como un arreglo vacío con relationship coverage complete, lo que significa que cada referencia de llamada resuelta fue devuelta, así que no se vio ningún callee resuelto y las llamadas en tiempo de ejecución no quedan probadas ausentes. B: export_evidence_bundle reporta cero unknowns, porque no se hizo ninguna llamada record_unknown, así que no se escribió ninguna pregunta y las preguntas todavía pueden existir. C: rea compare lista un registro con un arreglo right_evidence_ids vacío y lo clasifica unknown como una rama sin resolver, porque el bundle no tiene un marker de completitud, así que el registro está en un solo bundle y la eliminación no se concluye.',
}, f => {
  const columns = [
    { x: 20, kicker: 'A · analyze_function', top: { title: '"callees": []', sub: 'ev_b492c85e' }, middle: { title: 'coverage: complete', sub: ['cada referencia de llamada', 'resuelta fue devuelta'] }, bottom: { title: 'ningún callee resuelto', sub: 'llamadas runtime sin probar' } },
    { x: 225, kicker: 'B · la exportación del bundle', top: { title: '"unknowns": 0', sub: '10-mcp-14, bundle O1' }, middle: { title: 'sin record_unknown', sub: ['la sesión aún no tenía', 'ningún ResidualUnknown'] }, bottom: { title: 'no se escribió pregunta', sub: 'las preguntas aún existen' } },
    { x: 430, kicker: 'C · rea compare', top: { title: '"right_evidence_ids": []', sub: 'un registro del bundle O1', titleSize: 11 }, middle: { title: 'classification: unknown', sub: ['unresolved_branch, sin', 'completeness marker'] }, bottom: { title: 'en un solo bundle', sub: 'no se concluye la baja' } },
  ];
  columns.forEach(column => {
    f.kicker(column.x, 18, column.kicker);
    f.box({ x: column.x, y: 28, w: 190, h: 52, hue: 'grey', title: column.top.title, titleSize: column.top.titleSize, sub: column.top.sub });
    f.arrow([column.x + 95, 80], [column.x + 95, 105], { style: 'call' });
    f.box({ x: column.x, y: 106, w: 190, h: 60, hue: 'amber', title: column.middle.title, titleSize: 11.5, sub: column.middle.sub });
    f.arrow([column.x + 95, 166], [column.x + 95, 191], { style: 'state' });
    f.box({ x: column.x, y: 192, w: 190, h: 52, hue: 'grey', dash: 'dashed', title: column.bottom.title, titleSize: 11.5, sub: column.bottom.sub });
  });
});