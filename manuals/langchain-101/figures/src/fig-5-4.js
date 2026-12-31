'use strict';

const fs = require('fs');
const path = require('path');
const { figure, color } = require('../../../_shared/figkit.js');

const text = fs.readFileSync(path.join(__dirname, '../../capture/out/33-store.txt'), 'utf8');
const after = (heading, from = 0) => {
  const at = text.indexOf('\n[', text.indexOf(heading, from)) + 1;
  return JSON.parse(text.slice(at, text.indexOf('\n]', at) + 2));
};
const namespaces = after('list_namespaces():');
const shallow = after('list_namespaces(max_depth=2):');
const found = after("search(('users', 'ada')):");
const filtered = after("search(('users',), filter=...):");
const items = [...found, ...filtered].map(([ns, key, value]) => ({ ns: ns.join('/'), key, value: value.text || value.value }));
const lab = JSON.parse(fs.readFileSync(path.join(__dirname, '../../capture/lab/summary/stores-mac.json'), 'utf8'));
const partial = Object.entries(lab.backends).filter(([, b]) => b.cases && "search(('users','ali')) partial label" in b.cases);
if (!partial.length || partial.some(([, b]) => b.cases["search(('users','ali')) partial label"].length)) throw new Error('fig-5-4: a partial label matched in the lab');

const users = [...new Set(namespaces.map(ns => ns[1]))];
const leaves = namespaces.map(ns => ({ user: ns[1], name: ns[2], path: ns.join('/') }));
const CX = { 'users/ada/memories': 112, 'users/ada/settings': 306, 'users/grace/memories': 520 };
const userX = user => {
  const xs = leaves.filter(l => l.user === user).map(l => CX[l.path]);
  return (Math.min(...xs) + Math.max(...xs)) / 2;
};

module.exports = figure('fig-5-4', {
  height: 388,
  title: 'Los namespaces del store del kit',
  desc: `Un árbol de las etiquetas de namespace que devolvió list_namespaces: users, luego ${users.join(' y ')}, luego ${leaves.map(l => `${l.name} bajo ${l.user}`).join(', ')}. Bajo cada namespace están sus elementos con su key y value: ${items.map(i => `${i.key} "${i.value}" en ${i.ns}`).join(', ')}. Un área sombreada cubre ada y sus dos namespaces: search con el prefijo users, ada devolvió esos ${found.length} elementos. Una línea punteada bajo la segunda fila muestra dónde se detiene list_namespaces con max_depth 2, en ${shallow.length} namespaces. Una nota dice que una etiqueta parcial como ali no coincidió con nada en ${partial.length} backends de store en el lab.`,
}, f => {
  const adaLeaves = leaves.filter(l => l.user === 'ada');
  const left = Math.min(...adaLeaves.map(l => CX[l.path])) - 100;
  const right = Math.max(...adaLeaves.map(l => CX[l.path])) + 100;
  f.rect(left, 82, right - left, 252, { fill: color('teal-fill'), stroke: color('teal-ink'), dash: 'dashed' });
  f.text(left + 10, 324, `search(('users', 'ada')): ${found.length} items`, { size: 11.5, hue: 'teal', weight: 700 });

  const root = f.box({ x: 320, y: 12, w: 120, h: 30, hue: 'grey', title: 'users', anchor: 'middle', titleSize: 12 });
  const join = (from, to) => f.path(`M${from.cx} ${from.y + from.h} V${to.y - 10} H${to.cx} V${to.y - 1}`, { style: 'call', head: false });
  const userBox = {};
  users.forEach(user => {
    userBox[user] = f.box({ x: userX(user), y: 96, w: 120, h: 30, hue: 'violet', title: user, anchor: 'middle', titleSize: 12 });
    join(root, userBox[user]);
  });
  f.rule(20, 140, 620, 140, { hue: 'ink-mute', dash: 'dashed' });
  f.text(30, 153, `max_depth=2: ${shallow.length} namespaces`, { size: 11, hue: 'ink-soft' });
  leaves.forEach(leaf => {
    const box = f.box({ x: CX[leaf.path], y: 168, w: 140, h: 30, hue: 'teal', title: leaf.name, anchor: 'middle', titleSize: 12 });
    join(userBox[leaf.user], box);
    items.filter(item => item.ns === leaf.path).forEach((item, k) => {
      const y = 216 + k * 36;
      if (!k) f.rule(CX[leaf.path], 198, CX[leaf.path], y, { hue: 'teal' });
      f.rect(CX[leaf.path] - 92, y, 184, 30, { fill: color('paper'), stroke: color('teal-ink') });
      f.text(CX[leaf.path] - 84, y + 13, `key ${item.key}`, { size: 11, weight: 700, hue: 'teal' });
      f.text(CX[leaf.path] - 84, y + 26, item.value, { size: 11, serif: true, hue: 'ink-soft' });
    });
  });
  f.text(20, 362, `El namespace es una tupla de etiquetas completas. Un search por ('users', 'ali') no devolvió nada`, { size: 11, serif: true, hue: 'ink-soft' });
  f.text(20, 378, `en ninguno de los ${partial.length} backends del lab, porque una etiqueta nunca coincide con parte de otra.`, { size: 11, serif: true, hue: 'ink-soft' });
});
