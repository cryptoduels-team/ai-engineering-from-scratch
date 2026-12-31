'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, load } = require('../../../_shared/chart.js');

const cost = load(path.join(__dirname, '../../capture/lab/prodapp-mac/summary/cost-mac.json'));
const model = cost.models.haiku;
const convs = Object.entries(model.conversations).filter(([, c]) => c.billed_input > 0).sort(([a], [b]) => a.localeCompare(b));
const total = c => c.billed_input;
const yMax = Math.ceil(Math.max(...convs.map(([, c]) => total(c))) / 5000) * 5000;
const inside = convs.reduce((s, [, c]) => s + c.input, 0);
const outside = convs.reduce((s, [, c]) => s + c.billed_input - c.input, 0);
const ledger = model.ledger;

module.exports = figure('fig-9-4', {
  height: 330,
  title: 'Tokens de entrada por conversación de eval con Claude Haiku 5.5, dentro y fuera de spans de model.call',
  desc: `${convs.length} conversaciones. ${inside} tokens de entrada estaban dentro de spans de model.call, el caso 16 quedó fuera y ${outside} se facturaron fuera de ellos: llamadas del summarizer, y llamadas cuya respuesta un middleware de test reemplazó. El uso de Anthropic para toda la suite fue ${ledger.input_tokens} tokens de entrada en ${ledger.calls} llamadas, ${ledger.cost_usd} dólares.`,
}, f => {
  f.rect(16, 12, 14, 10, { hue: 'plum' });
  f.text(36, 21, 'dentro de spans de model.call', { size: 11 });
  f.rect(230, 12, 14, 10, { hue: 'rose' });
  f.text(250, 21, 'facturado, pero no en un span de model.call', { size: 11 });
  const c = chart(f, { x: 60, y: 56, w: 560, h: 210, xDomain: [0, convs.length], yDomain: [0, yMax], xTicks: [], yTicks: Array.from({ length: yMax / 5000 + 1 }, (_, i) => i * 5000), yLabel: 'input tokens en la conversación' });
  const slot = 560 / convs.length;
  convs.forEach(([user, conv], i) => {
    const x = c.px(i) + slot * 0.2;
    const w = slot * 0.6;
    f.rect(x, c.py(conv.input), w, c.py(0) - c.py(conv.input), { hue: 'plum' });
    if (total(conv) > conv.input) f.rect(x, c.py(total(conv)), w, c.py(conv.input) - c.py(total(conv)), { hue: 'rose' });
    f.text(x + w / 2, 284, user.replace('e', ''), { size: 11, anchor: 'middle', hue: 'ink-soft' });
  });
  f.text(340, 310, 'conversación de eval, por número de caso', { size: 11.5, anchor: 'middle', serif: true, hue: 'ink-soft' });
});
