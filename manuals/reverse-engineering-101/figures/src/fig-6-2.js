'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

function block(f, x, y, w, hue, head, lines) {
  const h = 26 + lines.length * 15 + 6;
  f.rect(x, y, w, h, { fill: color(`${hue}-fill`), stroke: color(`${hue}-ink`) });
  f.text(x + 10, y + 18, head, { size: 12, weight: 700, hue });
  lines.forEach((line, index) => f.text(x + 10, y + 36 + index * 15, line, { size: 11 }));
  return { x, y, w, h, cx: x + w / 2, bottom: y + h };
}

module.exports = figure('fig-6-2', {
  height: 416,
  title: 'inspect_wasm_artifact sobre ledger.wasm',
  desc: 'Fila superior: dos puntos de entrada, el comando CLI rea inspect-wasm-artifact y la llamada MCP tools/call inspect_wasm_artifact. Ambos llegan al proveedor wabt-artifact, que lee REA_WABT_BIN_DIRECTORY=/opt/homebrew/bin y copia ledger.wasm, 290 bytes, SHA-256 699f6ff7, a un module.wasm de solo lectura en un workspace privado. Tercera fila: tres programas WABT 1.0.42 corren sobre la copia, wasm-validate --enable-all, wasm-objdump -h -x y wasm2wat --enable-all. Abajo: un registro Evidence ev_3a09e4b0, observed, con validation valid, siete secciones, una interface de un import y cinco exports, el WAT decodificado con SHA-256 37eab56a, un tool profile y cinco limitaciones. runtime_execution y network_fetch son not-performed. La CLI imprime el registro, y MCP regresa el mismo registro como structuredContent con el marker de contenido no confiable.',
}, f => {
  const cli = f.box({ x: 20, y: 28, w: 290, h: 48, hue: 'blue', title: 'rea inspect-wasm-artifact', sub: 'CLI, exit 0 tras 1.5 s' });
  const mcp = f.box({ x: 330, y: 28, w: 290, h: 48, hue: 'indigo', title: 'tools/call inspect_wasm_artifact', sub: 'MCP paso 24, ok tras 404 ms' });
  const adapter = f.box({ x: 20, y: 104, w: 600, h: 56, hue: 'blue', title: 'provider wabt-artifact, REA_WABT_BIN_DIRECTORY=/opt/homebrew/bin', titleSize: 12, sub: ['copia ledger.wasm, 290 bytes, sha256 699f6ff7, a un module.wasm de solo lectura'] });
  f.arrow([cli.cx, 76], [cli.cx, adapter.y - 1], { style: 'call', label: 'ruta' });
  f.arrow([mcp.cx, 76], [mcp.cx, adapter.y - 1], { style: 'call', label: 'ruta' });

  const programs = [
    ['wasm-validate', '--enable-all', 'resultado: valid'],
    ['wasm-objdump', '-h -x', 'resultado: 7 secciones'],
    ['wasm2wat', '--enable-all', 'resultado: WAT decodificado'],
  ].map(([tool, args, result], index) => {
    const x = 20 + index * 205;
    const box = f.box({ x, y: 196, w: 190, h: 62, hue: 'grey', title: tool, sub: [`${args}, banner 1.0.42`, result] });
    f.arrow([box.cx, adapter.y + adapter.h], [box.cx, box.y - 1], { style: 'call' });
    return box;
  });

  const record = block(f, 20, 294, 600, 'teal', 'Evidence ev_3a09e4b0, confidence observed', [
    'sections: Type, Import, Function, Memory, Export, Code, Data',
    'interface: 1 import env.log, 5 exports con firmas tipadas',
    'wat: decoded-wat, sha256 37eab56a, tool_profile: 3 comandos',
    'limitations: 5, runtime_execution y network_fetch not-performed',
  ]);
  programs.forEach(box => f.arrow([box.cx, box.y + box.h], [box.cx, record.y - 1], { style: 'reply' }));
  f.text(20, record.bottom + 20, 'La CLI imprime este registro. MCP regresa el mismo id como structuredContent.', { size: 11, serif: true, hue: 'ink-soft' });
});