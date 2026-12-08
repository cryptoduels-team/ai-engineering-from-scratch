'use strict';

const { figure } = require('../../../_shared/figkit.js');

const groups = [
  { label: 'el servidor no arranca', hue: 'rose', rows: [
    ['la descarga se cuelga', 'tamaño de la carpeta de cache', 'hf download'],
    ['modelo no soportado', 'arquitectura en el error', 'mira la lista'],
    ['error de driver o PTX', 'texto del error', 'actualiza driver'],
    ['KV cache y longitud máxima', 'longitud en el error', '2.2'],
    ['memoria libre bajo la porción', 'nvidia-smi', '2.2'],
    ['crash con KV cache FP8', 'línea del backend', '2.4'],
    ['DGX Spark sin memoria', 'free -g', '2.3'],
    ['primer arranque lento, GB10', 'Model loading took', '2.3'],
    ['falla el paso de compilación', 'torch.compile error', 'limpia la cache'],
    ['arranca multi-GPU y se cuelga', 'NCCL_DEBUG=TRACE', '6.1'],
    ['longitud máxima más corta', 'longitud derivada', '2.6'],
  ] },
  { label: 'fallan las peticiones', hue: 'rose', rows: [
    ['HTTP 400, context length', 'conteos en el error', 'petición corta'],
    ['toda petición falla', 'EngineCore error', 'reinicia'],
  ] },
  { label: 'el servidor es lento', hue: 'amber', rows: [
    ['el primer token tarda segundos', 'waiting, uso de KV', '3.1'],
    ['huecos largos, muchos usuarios', 'P99 contra mediana', '3.3'],
    ['suben las preemptions', 'num_preemptions', '3.1'],
    ['n-gram rinde menos', 'async warning', '4.2'],
    ['arranque eager lento', 'primeras peticiones', '4.3'],
    ['NVFP4 lento en GB10', 'TPOT contra 0.28', 'fija la release'],
  ] },
  { label: 'la salida es incorrecta', hue: 'violet', rows: [
    ['la respuesta empieza con think', 'campo content', '3.10'],
    ['un token repetido', 'hit de cache, spec', 'apaga uno'],
    ['JSON inválido con spec', 'corre sin spec', '3.5'],
    ['la salida cambia por run', 'misma petición sola', '3.8'],
  ] },
  { label: 'el benchmark es incorrecto', hue: 'olive', rows: [
    ['segundo run más rápido', 'hits de prefix cache', '5.1'],
  ] },
];

const ROW = 21;
const HEAD = 22;
const count = groups.reduce((n, g) => n + g.rows.length, 0);
const height = 34 + groups.length * HEAD + count * ROW + 6;

module.exports = figure('fig-7-1', {
  height,
  title: 'Cada entrada de troubleshooting: el síntoma, el primer check y dónde está el arreglo',
  desc: 'Veinticuatro síntomas en cinco grupos: el servidor no arranca, fallan las peticiones, el servidor es lento, la salida es incorrecta y el benchmark es incorrecto. Cada fila da la primera línea de log o métrica a revisar y la sección o acción que lo arregla.',
}, f => {
  f.kicker(20, 18, 'lo que ves');
  f.kicker(300, 18, 'revisa primero');
  f.kicker(500, 18, 'luego');
  let y = 30;
  for (const group of groups) {
    f.rect(20, y + 3, 600, HEAD - 6, { hue: group.hue });
    f.text(28, y + 15, group.label, { size: 11, weight: 700, max: 580 });
    y += HEAD;
    for (const [symptom, check, then] of group.rows) {
      f.text(28, y + 14, symptom, { size: 11, max: 264 });
      f.text(300, y + 14, check, { size: 11, serif: true, hue: 'ink-soft', max: 190 });
      f.text(500, y + 14, then, { size: 11, hue: 'blue', max: 118 });
      f.rule(20, y + ROW, 620, y + ROW, { hue: 'grey' });
      y += ROW;
    }
  }
});