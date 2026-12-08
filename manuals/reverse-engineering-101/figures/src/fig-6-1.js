'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-6-1', {
  height: 456,
  title: 'El grafo de la aplicación de ledger-desk',
  desc: 'El grafo que analyze_javascript_application devuelve para el fixture js-app, dibujado como cajas con los nombres de relación en las flechas. Fila uno: el package ledger-desk carga el electron-main main.js, que contiene el BrowserWindow en las líneas 8 a 16. Fila dos: main.js carga el electron-renderer index.html, el BrowserWindow carga el electron-preload preload.js, y preload.js expone el context-bridge-api ledger con tres miembros. Fila tres: preload.js invoca los ipc-channels ledger:percent-change y ledger:grade-label y envía en ledger:log. Fila cuatro: tres ipc-handlers en main.js manejan esos canales. Fila cinco: index.html carga el javascript-asset renderer.js, que llama al endpoint de red /api/ledger/latest con fetch y hace persists_to al storage ledger:latest con localStorage.setItem.',
}, f => {
  const a1 = f.box({ x: 20, y: 28, w: 180, h: 52, hue: 'olive', title: 'ledger-desk', titleSize: 12, sub: ['package, package.json'] });
  const b1 = f.box({ x: 230, y: 28, w: 180, h: 52, hue: 'olive', title: 'main.js', titleSize: 12, sub: ['electron-main'] });
  const c1 = f.box({ x: 440, y: 28, w: 180, h: 52, hue: 'olive', title: 'BrowserWindow@8:17-16:4', titleSize: 11, sub: ['browser-window'] });
  f.arrow(a1.right(), [b1.x - 1, a1.cy], { style: 'call' });
  f.arrow(b1.right(), [c1.x - 1, b1.cy], { style: 'call' });
  f.text(215, 22, 'carga', { size: 11, anchor: 'middle', hue: 'ink-soft' });
  f.text(425, 22, 'contiene', { size: 11, anchor: 'middle', hue: 'ink-soft' });

  const a2 = f.box({ x: 20, y: 112, w: 180, h: 52, hue: 'olive', title: 'index.html', titleSize: 12, sub: ['electron-renderer'] });
  const b2 = f.box({ x: 230, y: 112, w: 180, h: 52, hue: 'olive', title: 'ledger', titleSize: 12, sub: ['context bridge, 3 miembros'] });
  const c2 = f.box({ x: 440, y: 112, w: 180, h: 52, hue: 'olive', title: 'preload.js', titleSize: 12, sub: ['electron-preload'] });
  f.path('M250 80 V96 H110 V111', { style: 'call' });
  f.text(180, 92, 'carga', { size: 11, anchor: 'middle', hue: 'ink-soft', knock: true });
  f.arrow([c1.cx, 80], [c1.cx, c2.y - 1], { style: 'call', label: 'carga' });
  f.arrow(c2.left(), [b2.x + b2.w + 1, c2.cy], { style: 'call' });
  f.text(425, 106, 'expone', { size: 11, anchor: 'middle', hue: 'ink-soft' });

  const a3 = f.box({ x: 20, y: 196, w: 180, h: 52, hue: 'olive', title: 'ledger:percent-change', titleSize: 12, sub: ['ipc-channel'] });
  const b3 = f.box({ x: 230, y: 196, w: 180, h: 52, hue: 'olive', title: 'ledger:grade-label', titleSize: 12, sub: ['ipc-channel'] });
  const c3 = f.box({ x: 440, y: 196, w: 180, h: 52, hue: 'olive', title: 'ledger:log', titleSize: 12, sub: ['ipc-channel'] });
  f.arrow([560, 164], [560, c3.y - 1], { style: 'call', label: 'envía' });
  f.path('M520 164 V182 H320 V195', { style: 'call' });
  f.text(430, 178, 'invoca', { size: 11, anchor: 'middle', hue: 'ink-soft', knock: true });
  f.path('M480 164 V188 H110 V195', { style: 'call' });

  const a4 = f.box({ x: 20, y: 280, w: 180, h: 52, hue: 'olive', title: 'ledger:percent-change', titleSize: 12, sub: ['handler, ipcMain.handle'] });
  const b4 = f.box({ x: 230, y: 280, w: 180, h: 52, hue: 'olive', title: 'ledger:grade-label', titleSize: 12, sub: ['handler, ipcMain.handle'] });
  const c4 = f.box({ x: 440, y: 280, w: 180, h: 52, hue: 'olive', title: 'ledger:log', titleSize: 12, sub: ['handler, ipcMain.on'] });
  [[a4, a3], [b4, b3], [c4, c3]].forEach(([handler, channel]) => f.arrow([handler.cx, handler.y - 1], [channel.cx, channel.y + channel.h + 1], { style: 'call', label: 'maneja' }));

  const a5 = f.box({ x: 20, y: 364, w: 180, h: 52, hue: 'olive', title: 'renderer.js', titleSize: 12, sub: ['javascript-asset'] });
  const b5 = f.box({ x: 230, y: 364, w: 180, h: 52, hue: 'grey', title: '/api/ledger/latest', titleSize: 12, sub: ['endpoint, fetch'] });
  const c5 = f.box({ x: 440, y: 364, w: 180, h: 52, hue: 'teal', title: 'ledger:latest', titleSize: 12, sub: ['storage, localStorage'] });
  f.path('M20 150 H12 V390 H19', { style: 'call' });
  f.text(14, 266, 'carga', { size: 11, hue: 'ink-soft', knock: true });
  f.arrow(a5.right(), [b5.x - 1, a5.cy], { style: 'effect' });
  f.text(215, 358, 'llama', { size: 11, anchor: 'middle', hue: 'olive' });
  f.path('M110 416 V430 H530 V417', { style: 'write' });
  f.text(320, 444, 'persists_to', { size: 11, anchor: 'middle', hue: 'teal' });
  void b4;
  void a2;
});