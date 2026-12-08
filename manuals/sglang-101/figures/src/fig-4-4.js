'use strict';

const { figure } = require('../../../_shared/figkit.js');

module.exports = figure('fig-4-4', {
  height: 330,
  title: 'Cómo decide SGLang el formato de pesos',
  desc: 'Cuatro filas, cada una un checkpoint y un flag de cuantización. Un checkpoint FP8 sin flag corre como fp8. Un checkpoint modelopt con modelopt_fp4 es un par compatible conocido y corre. Un checkpoint GPTQ sin flag se convierte en runtime y corre en el kernel Marlin. Un checkpoint GPTQ con el flag gptq en un build de CUDA salta la conversión y falla al arranque con Unknown quantization method.',
}, f => {
  f.kicker(20, 18, 'checkpoint quant_method');
  f.kicker(230, 18, '--quantization');
  f.kicker(430, 18, 'resultado al arranque');
  const rows = [
    { ckpt: 'fp8', flag: 'sin fijar', result: 'fp8', sub: 'leído del checkpoint', ok: true },
    { ckpt: 'modelopt', flag: 'modelopt_fp4', result: 'modelopt_fp4', sub: 'par compatible conocido', ok: true },
    { ckpt: 'gptq', flag: 'sin fijar', result: 'gptq_marlin', sub: 'convertido en runtime', ok: true },
    { ckpt: 'gptq', flag: 'gptq', result: 'error de arranque', sub: 'Unknown quantization method', ok: false },
  ];
  rows.forEach((row, index) => {
    const y = 30 + index * 74;
    const ckpt = f.box({ x: 20, y, w: 150, h: 48, hue: 'teal', title: row.ckpt, sub: 'pesos en disco' });
    const flag = f.box({ x: 230, y, w: 150, h: 48, hue: 'olive', title: row.flag, sub: 'tu línea de comandos' });
    f.box({ x: 430, y, w: 190, h: 48, hue: row.ok ? 'violet' : 'rose', title: row.result, sub: row.sub, dash: row.ok ? undefined : 'dashed' });
    f.arrow(ckpt.right(), [229, y + 24], { style: 'call' });
    f.arrow(flag.right(), [429, y + 24], { style: row.ok ? 'call' : 'fail' });
  });
});
