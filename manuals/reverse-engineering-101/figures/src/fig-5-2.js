'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

function block(f, x, y, w, hue, head, lines) {
  const h = 26 + lines.length * 15 + 6;
  f.rect(x, y, w, h, { fill: color(`${hue}-fill`), stroke: color(`${hue}-ink`) });
  f.text(x + 10, y + 18, head, { size: 12, weight: 700, hue });
  lines.forEach((line, index) => f.text(x + 10, y + 36 + index * 15, line, { size: 11 }));
  return { x, y, w, h, cx: x + w / 2, bottom: y + h };
}

module.exports = figure('fig-5-2', {
  height: 500,
  title: 'Un ResidualUnknown y su cadena de revisiones',
  desc: 'A la izquierda, la revision 1 del unknown que compare_functions registra cuando cambia la comparación de _total: un id unk_ hasheado desde domain, question, scope digest y comparison scope, revision 1 con un predecessor null, status contradicted, severity medium, domain function-comparison, un comparison scope que nombra la comparación y sus cinco dimensiones cambiadas, el dossier izquierdo y el registro de comparación como supporting evidence y el dossier derecho como contradicting evidence, los bytes del artifact como autoridad requerida, la confianza requerida observed, un probe analyze_function recomendado y un id de mutation evidence. A la derecha, lo que cambia update_unknown: expected_revision 1, revision 2, el digest de la revision anterior, un digest de revision nuevo, status resolved con una resolución verificada y dos ids de mutation evidence. Abajo, el registro Evidence de mutación que toda change escribe, del proveedor rea-unknown-registry.',
}, f => {
  f.kicker(20, 18, 'record_unknown, como lo llama compare_functions');
  f.kicker(400, 18, 'update_unknown');
  const first = block(f, 20, 30, 330, 'amber', 'ResidualUnknown, revision 1', [
    'unknown_id: unk_ + SHA-256 de domain,',
    '  question, scope_digest, comparison scope',
    'revision: 1',
    'previous_revision_digest: null',
    'revision_digest: SHA-256 de estas filas',
    'scope_digest: el digest del objetivo abierto',
    'question: Function comparison is changed',
    '  (comparison ev_40ba96d8)',
    'status: contradicted',
    'severity: medium',
    'domain: function-comparison',
    'comparison_conclusion_scope: ev_40ba96d8,',
    '  assembly, cfg, pseudocode, references,',
    '  strings_names',
    'supporting_evidence_ids: ev_a1fe53ff,',
    '  ev_40ba96d8',
    'contradicting_evidence_ids: ev_bfe3275b',
    'required_authority: los bytes del artifact',
    'required_confidence: observed',
    'recommended_probes: analyze_function',
    'relationships: [], resolution: null',
    'mutation_evidence_ids: 1 registro del registry',
  ]);
  const second = block(f, 400, 30, 220, 'amber', 'tras update_unknown', [
    'expected_revision: 1',
    'revision: 2',
    'previous_revision_digest:',
    '  el digest de la revision 1',
    'revision_digest: nuevo',
    'status: resolved',
    'resolution: verified,',
    '  rationale, evidence_ids',
    'mutation_evidence_ids: 2',
    'sin cambios: unknown_id,',
    '  question, domain,',
    '  scope_digest, comparison scope',
  ]);
  f.arrow([first.x + first.w, 120], [second.x - 1, 120], { style: 'state', label: 'actualiza' });
  const mutation = f.box({ x: 20, y: 432, w: 600, h: 56, hue: 'teal', title: 'Evidence de mutación: provider rea-unknown-registry, version 1', sub: ['predicate rea.residual-unknown-mutation, confidence derived, authority analyst-inference', 'limitation: Registry mutation evidence records analyst intent, not proof of the answer.'] });
  f.arrow([110, first.bottom], [110, mutation.y - 1], { style: 'write' });
  f.arrow([510, second.bottom], [510, mutation.y - 1], { style: 'write', label: 'un registro más' });
});