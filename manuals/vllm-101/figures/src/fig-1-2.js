'use strict';

const { figure } = require('../../../_shared/figkit.js');

const rows = [
  ['version', '0.31.0', 'la release que corre'],
  ['Using V2 Model Runner', 'V2', 'qué model runner corre'],
  ['attention backend', 'FLASH_ATTN', 'qué kernels corren attention'],
  ['Model loading took', '56.93 GiB, 330 s', 'memoria que ocupan los pesos'],
  ['Available KV cache memory', '31.32 GiB', 'memoria sobrante para el KV cache'],
  ['GPU KV cache size', '234,960 tokens', 'cuántos usuarios caben'],
];

module.exports = figure('fig-1-2', {
  height: 346,
  title: 'Las seis líneas de arranque a leer tras cada inicio',
  desc: 'Seis líneas del log de arranque de vLLM 0.31.0 en un DGX Spark con Qwen3-30B-A3B: versión 0.31.0, el model runner V2, el backend de attention FLASH_ATTN, 56.93 GiB de pesos cargados en 330 segundos, 31.32 GiB sobrantes para el KV cache y un pool de 234,960 tokens.',
}, f => {
  f.kicker(20, 18, 'línea del log');
  f.kicker(250, 18, 'nuestro valor');
  f.kicker(410, 18, 'lo que decide');
  rows.forEach(([line, value, decides], index) => {
    const y = 30 + index * 50;
    f.box({ x: 20, y, w: 218, h: 38, hue: 'blue', title: line, titleSize: 11.5, align: 'left' });
    f.text(250, y + 24, value, { size: 12, weight: 700, hue: index === 5 ? 'green' : 'ink' });
    f.text(410, y + 24, decides, { size: 11.5, serif: true, hue: 'ink-soft' });
  });
  f.text(20, 338, 'Busca cada línea una vez tras cada inicio, antes de enviar tráfico.', { size: 11, serif: true, hue: 'ink-soft' });
});