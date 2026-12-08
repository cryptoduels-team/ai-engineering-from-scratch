'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-3-1', {
  height: 320,
  title: 'El registro inspect-artifact de ledger-arm64-O1',
  desc: 'Un registro Evidence del proveedor rea-artifact-graph. Su subject es ledger-arm64-O1, un Mach-O de 33872 bytes cuyo SHA-256 empieza en 01b5d08b. Un substep, inventory_artifact, produjo un manifest con un nodo, una ocurrencia y ninguna arista. Una rama sin explorar dice que open_binary no se ejecutó, y el siguiente probe nombra open_binary con authority native-analysis-provider.',
}, f => {
  f.kicker(20, 18, 'el registro');
  f.kicker(360, 18, 'lo que vio');
  const record = f.box({ x: 20, y: 26, w: 280, h: 62, hue: 'teal', title: 'Evidence ev_0e878985', sub: ['operation inspect_artifact', 'confianza observed · sin motor de análisis'] });
  const subject = f.box({ x: 360, y: 26, w: 260, h: 62, hue: 'green', title: 'subject ledger-arm64-O1', sub: ['formato mach-o · 33872 bytes', 'sha256 empieza en 01b5d08b'] });
  f.arrow(record.right(), [subject.x - 1, record.cy], { style: 'call', label: 'hashea', packet: false });
  const substep = f.box({ x: 20, y: 118, w: 280, h: 62, hue: 'blue', title: 'substep inventory_artifact', sub: ['status completed · su propio Evidence', 'manifest agm_8e2e5c4c · 1 nodo · 0 aristas'] });
  f.arrow(record.bottom(), [record.cx, substep.y - 1], { style: 'call', label: 'ejecuta', packet: false });
  const occurrence = f.box({ x: 360, y: 118, w: 260, h: 62, hue: 'green', title: 'occurrence occ_35a9bb48', sub: ['logical_path . · entry_kind file', 'kind executable · hash verificado'] });
  f.arrow(substep.right(), [occurrence.x - 1, substep.cy], { style: 'call', label: 'registra', packet: false });
  const branch = f.box({ x: 20, y: 210, w: 280, h: 62, hue: 'amber', dash: 'dashed', title: 'unexplored_branches[0]', sub: ['reason format-specific-analysis-required', 'open_binary no se ejecutó'] });
  f.arrow(substep.bottom(), [substep.cx, branch.y - 1], { style: 'state', label: 'deja', packet: false });
  const probe = f.box({ x: 360, y: 210, w: 260, h: 62, hue: 'blue', title: 'next_probe open_binary', sub: ['authority native-analysis-provider', 'liga primero un proveedor profundo'] });
  f.arrow(branch.right(), [probe.x - 1, probe.cy], { style: 'state', label: 'siguiente', packet: false });
  f.text(20, 304, 'cobertura complete-within-substeps · 1 substep · 1 observación · 1 rama · 1 probe · 0 omitidos', { size: 11, serif: true, hue: 'ink-soft' });
});