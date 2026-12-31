'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { chart, load } = require('../../../_shared/chart.js');

const S = load(path.join(__dirname, '../../capture/lab/bench/summary-mac.json'));
const T = S.toolscale.cells;
const Q4 = 'qwen3:4b-instruct-2507-q4_K_M';
const SIZES = [5, 20, 50, 100];
const get = (m, n, s) => {
  const c = T[`${m}|${n}|${s}`];
  if (!c) throw new Error(`fig-4-4b: no cell ${m} ${n} ${s}`);
  return c;
};
const median = xs => {
  const s = xs.slice().sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const PANELS = [
  { m: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', sels: ['off', 'on'], x: 70 },
  { m: Q4, name: 'Qwen3 4B on the Mac', sels: ['off', 'on', 'on_desc'], x: 380 },
];
const HUE = { off: 'blue', on: 'plum', on_desc: 'plum' };
const DX = { off: -9, on: 0, on_desc: 9 };
const money = v => `$${v.toFixed(3)}`;
const hk = s => SIZES.map(n => get('claude-haiku-5-5', n, s));
const tokOff = hk('off').map(c => c.in_tok_med);
const tokOn = hk('on').map(c => c.in_tok_med);

module.exports = figure('fig-4-4b', {
  height: 470,
  title: 'Tokens de prompt de cada ejecución contra el número de herramientas',
  desc: `Dos gráficos de puntos de los tokens de prompt de cada ejecución, en escala log, en 5, 20, 50 y 100 herramientas, sin el selector en azul y con LLMToolSelectorMiddleware en plum. En Claude Haiku 5.5 la ejecución mediana envió ${tokOff.map(v => Math.round(v)).join(', ')} tokens sin el selector y ${tokOn.map(v => Math.round(v)).join(', ')} con él, en ${hk('off').map(c => c.calls_med).join(', ')} y ${hk('on').map(c => c.calls_med).join(', ')} llamadas al modelo. Con caché de prompt las diez ejecuciones en 100 herramientas costaron ${money(hk('off')[3].cost_sum)} sin el selector y ${money(hk('on')[3].cost_sum)} con él. En Qwen3 4B el selector cortó los tokens, y las ejecuciones fallaron en su lugar.`,
}, f => {
  PANELS.forEach((p, pi) => {
    f.beat(pi + 1);
    f.kicker(p.x - 50, 22, pi ? 'b. Qwen3 4B, el Mac' : 'a. Claude Haiku 5.5');
    const C = chart(f, { x: p.x, y: 52, w: 230, h: 230, xDomain: [-0.5, 3.5], yScale: 'log10', yDomain: [50, 100000], yTicks: [100, 1000, 10000, 100000], yFormat: v => `${v / 1000}k`, xTicks: [0, 1, 2, 3], xFormat: i => String(SIZES[i]), xLabel: 'tools ligadas al agent', yLabel: 'tokens de prompt por ejecución' });
    p.sels.forEach(s => {
      const pts = SIZES.map((n, i) => {
        const c = get(p.m, n, s);
        c.runs.forEach((r, k) => f.dot(C.px(i) + DX[s] + ((k % 3) - 1) * 2, C.py(r.in), { hue: HUE[s], r: 1.7 }));
        return [i + DX[s] / 60, c.in_tok_med];
      });
      C.series(pts, { hue: HUE[s], dash: s === 'on_desc' ? 'dashed' : 'solid', dots: false, width: 1.4 });
    });
  });
  f.beat(0);
  const ty = 342;
  f.kicker(20, ty, 'a. cobrado por 10 ejecuciones, con caché');
  SIZES.forEach((n, i) => f.text(178 + i * 64, ty + 20, `${n}`, { size: 11, hue: 'ink', anchor: 'end', weight: 700 }));
  [['off', 'sin selector'], ['on', 'selector']].forEach(([s, name], r) => {
    f.text(20, ty + 38 + r * 18, name, { size: 11, hue: HUE[s] });
    SIZES.forEach((n, i) => f.text(178 + i * 64, ty + 38 + r * 18, money(get('claude-haiku-5-5', n, s).cost_sum), { size: 11, hue: 'ink', anchor: 'end' }));
  });
  [['off', 'sin selector'], ['on', 'selector']].forEach(([s, name], r) => {
    f.text(20, ty + 76 + r * 18, `${name}, llamadas`, { size: 11, hue: HUE[s] });
    SIZES.forEach((n, i) => f.text(178 + i * 64, ty + 76 + r * 18, String(get('claude-haiku-5-5', n, s).calls_med), { size: 11, hue: 'ink', anchor: 'end' }));
  });
  f.kicker(370, ty, 'b. segundos medianos por ejecución');
  SIZES.forEach((n, i) => f.text(520 + i * 33, ty + 20, `${n}`, { size: 11, hue: 'ink', anchor: 'end', weight: 700 }));
  [['off', 'ninguno'], ['on', 'selector'], ['on_desc', '+ lista']].forEach(([s, name], r) => {
    f.text(380, ty + 38 + r * 18, name, { size: 11, hue: HUE[s] });
    SIZES.forEach((n, i) => f.text(520 + i * 33, ty + 38 + r * 18, String(Math.round(get(Q4, n, s).wall_med)), { size: 11, hue: 'ink', anchor: 'end' }));
  });
  f.text(380, ty + 104, 'punteada: selector + lista', { size: 11, serif: true, hue: 'plum' });
});
