'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

const rows = [
  ['procedure', '_grade 0x100000518', 'entrada, clasificación, cuerpo 60 B'],
  ['pseudocode', 'un string', 'texto del decompilador, compilable false'],
  ['assembly', '15 líneas', 'texto del Listing, dirección primero'],
  ['comments', '[]', 'comentarios de la base en la entrada'],
  ['callers', '[]', 'solo callers resueltos'],
  ['callees', '[]', 'solo callees resueltos'],
  ['incoming_references', '1 DATA', 'desde 0x10000811a, sin procedure dueño'],
  ['outgoing_references', '2', 'CONDITIONAL_JUMP, lectura DATA'],
  ['unresolved_calls', '[]', 'llamadas sin destino conocido'],
  ['referenced_strings', '[]', 'strings a los que llega el cuerpo'],
  ['referenced_names', '2', 'LAB_10000054c, DAT_1000007d0'],
  ['basic_blocks', '3', 'solo sucesores dentro del cuerpo'],
  ['native_api', '__cdecl, default', 'hechos de la firma, jump_tables []'],
  ['native_value_flow', '14 ops, 12 aristas', 'high p-code, truncated false'],
  ['facet_availability', '8 facetas, available', 'si cada faceta fue observada'],
  ['limitations', '4 + 10 en el registro', 'más 3 en native_api, 5 en value flow'],
];

module.exports = figure('fig-4-8', {
  height: 444,
  title: 'Las dieciséis facetas del dossier de _grade',
  desc: 'Una tabla con las dieciséis claves de normalized_result en el registro analyze_function para _grade: procedure, pseudocode, assembly, comments, callers, callees, incoming_references, outgoing_references, unresolved_calls, referenced_strings, referenced_names, basic_blocks, native_api, native_value_flow, facet_availability y limitations, cada una con su valor para _grade y una nota de lo que guarda la faceta.',
}, f => {
  f.kicker(20, 18, 'faceta');
  f.kicker(200, 18, 'para _grade');
  f.kicker(380, 18, 'qué guarda');
  f.box({ x: 20, y: 26, w: 600, h: 26, hue: 'teal', title: 'Evidence ev_41e8ca1c · analyze_function · observed', align: 'left', titleSize: 12 });
  rows.forEach(([field, value, note], index) => {
    const y = 52 + index * 24;
    f.rect(20, y, 600, 24, { fill: color('paper'), stroke: color('panel-edge') });
    f.text(32, y + 16, field, { size: 11.5, hue: 'ink-soft' });
    f.text(200, y + 16, value, { size: 11.5 });
    f.rule(360, y + 12, 372, y + 12, { hue: 'violet' });
    f.text(380, y + 16, note, { size: 11, serif: true, hue: 'ink-soft' });
  });
});