'use strict';

const { figure } = require('../../../_shared/figkit.js');

const checks = [
  ['node', ['22.22.0', 'ok true, healthy']],
  ['ghidra', ['GHIDRA_INSTALL_DIR', 'ghidra/12.1.4/libexec']],
  ['ghidra-platform', ['darwin', 'ok true, healthy']],
  ['ghidra-architecture', ['arm64', 'ok true, healthy']],
  ['ghidra-installation', ['application.properties', 'ok true, healthy']],
  ['ghidra-version', ['12.1.4', 'policy: 12.1.x, JDK 21']],
  ['ghidra-headless', ['support/analyzeHeadless', 'ok true, healthy']],
  ['ghidra-native_decompiler', ['os/mac_arm_64/decompile', 'coincide con mach-o arm64']],
  ['ghidra-java', ['21.0.12.1, JDK de 64-bit', 'ok true, healthy']],
];

module.exports = figure('fig-2-2', {
  height: 360,
  title: 'Las nueve comprobaciones de rea doctor para el alcance de Ghidra',
  desc: 'Nueve cajas en tres filas, leídas de izquierda a derecha y luego hacia abajo, cada una con el detalle que devolvió el Mac de la captura: node 22.22.0, ghidra con GHIDRA_INSTALL_DIR en ghidra/12.1.4/libexec, ghidra-platform darwin, ghidra-architecture arm64, ghidra-installation application.properties, ghidra-version 12.1.4 contra la policy 12.1.x con JDK 21, ghidra-headless support/analyzeHeadless, ghidra-native_decompiler os/mac_arm_64/decompile que reporta mach-o arm64 y coincide, y ghidra-java 21.0.12.1 como un JDK de 64-bit. Las flechas conectan las comprobaciones en orden. Dos cajas de resultado abajo leen healthy true para el alcance explícito con providers ghidra y exit 0, y environment_healthy false para el conjunto global del audit que la captura filtró.',
}, f => {
  f.kicker(20, 18, 'rea doctor --provider ghidra · en orden');
  const boxes = checks.map(([title, sub], index) => {
    const col = index % 3;
    const row = Math.floor(index / 3);
    return f.box({ x: 20 + col * 205, y: 30 + row * 84, w: 190, h: 64, hue: 'violet', title, sub, titleSize: 11 });
  });
  boxes.forEach((box, index) => {
    const next = boxes[index + 1];
    if (!next) return;
    if (next.y === box.y) f.arrow(box.right(), [next.x - 1, box.cy], { style: 'call' });
    else f.path(`M${box.cx} ${box.y + box.h} V${box.y + box.h + 10} H${next.cx} V${next.y - 1}`, { style: 'call' });
  });
  f.path('M525 262 V276 H165 V289', { style: 'state' });
  f.path('M525 262 V276 H475 V289', { style: 'reply' });
  f.box({ x: 20, y: 290, w: 290, h: 56, hue: 'amber', title: 'healthy: true', sub: ['alcance explícito, providers [ghidra]', 'exit 0, en menos de un segundo'], titleSize: 12 });
  f.box({ x: 330, y: 290, w: 290, h: 56, hue: 'grey', title: 'environment_healthy: false', sub: ['conjunto global del audit, fuera', 'del alcance: filtrado de la captura'], titleSize: 12 });
});