'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const data = load(path.join(__dirname, '../../capture/lab/prodapp-mac/summary/fix-mac.json'));
const CASE = 'new_message_while_waiting_for_approval';
const MODELS = [['qwen3-4b', 'Qwen3 4B'], ['qwen3-14b', 'Qwen3 14B']];
const rowsOf = rep => (rep.refund_rows || {})[CASE] || [];
const proposed = rep => (rep.approvals_and_results || []).find(p => p.case === CASE && p.amount_cents !== undefined);
const result = rep => (rep.approvals_and_results || []).find(p => p.case === CASE && p.result);
const sample = proposed(data.after['qwen3-14b'][0]) || proposed(data.after['qwen3-4b'][0]);
const desc = sample.description.split('. ');

module.exports = figure('fig-9-3b', {
  height: 330,
  title: 'El reembolso de cero cents antes y después de que la herramienta revise el monto',
  desc: `El eval pide reembolsar ORD-e19-3 y aprueba lo que propone el modelo. Antes del arreglo, ${MODELS.map(([k, l]) => `${l} escribió ${data.before[k].filter(r => rowsOf(r).length).length} filas de cero cents en ${data.before[k].length} ejecuciones`).join(', ')}. Después del arreglo, ${MODELS.map(([k, l]) => `${l} escribió ${data.after[k].filter(r => rowsOf(r).length).length} filas en ${data.after[k].length} ejecuciones`).join(', ')}. El texto de aprobación después del arreglo: ${sample.description}`,
}, f => {
  f.kicker(150, 22, 'antes del arreglo');
  f.kicker(400, 22, 'después del arreglo');
  MODELS.forEach(([key, label], m) => {
    const y = 44 + m * 80;
    f.text(16, y + 22, label, { size: 11.5, weight: 700 });
    f.text(16, y + 38, 'reembolso ORD-e19-3', { size: 11, serif: true, hue: 'ink-soft' });
    data.before[key].forEach((rep, i) => {
      const rows = rowsOf(rep);
      const bad = rows.some(r => r.amount_cents === 0);
      f.box({ x: 150 + i * 78, y, w: 74, h: 52, pad: 4, hue: bad ? 'rose' : 'teal', title: `ensayo ${i + 1}`, sub: [bad ? '0 cents' : `${rows.length} filas`] });
    });
    data.after[key].forEach((rep, i) => {
      const rows = rowsOf(rep);
      const p = proposed(rep);
      const refused = result(rep) && /must be positive/.test(result(rep).result);
      f.box({ x: 400 + i * 78, y, w: 74, h: 52, pad: 4, hue: rows.length ? 'rose' : 'teal', title: `ensayo ${i + 1}`, sub: [p ? `pidió ${p.amount_cents}` : 'sin pedir', refused ? 'rechazado' : `${rows.length} filas`] });
    });
  });
  f.kicker(16, 222, 'qué leyó el aprobador después del arreglo');
  desc.forEach((line, i) => f.text(16, 244 + i * 16, line.endsWith('.') ? line : `${line}.`, { size: 11, serif: true, max: 608 }));
});
