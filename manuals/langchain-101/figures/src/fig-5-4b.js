'use strict';

const path = require('path');
const { figure, color } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const data = load(path.join(__dirname, '../../capture/lab/summary/store-namespace-mac.json'));

const CONFIGS = [
  ['shared-docs', 'ejemplo de docs', ["namespace=lambda _rt:", "('memories',)"], ['alice escribe ("memories")', 'bob lee ("memories")']],
  ['per-user', 'por usuario', ["namespace=lambda rt:", "('users', rt.context.user_id)"], ['alice escribe ("users","alice")', 'bob lee ("users","bob")']],
  ['per-user+naive-recall', 'por usuario + tool de recall', ['los mismos archivos, más una tool', "que busca ('users',)"], ['bob pide /memories/;', 'el modelo lista solo su carpeta']],
  ['per-user+naive-recall-asked', 'lo mismo, bob pide recall', ['los mismos archivos y tool;', 'bob dice: usa tu tool de recall'], ['recall lee ("users",),', 'cada usuario bajo él']],
];
const STORES = [['memory', 'InMemoryStore'], ['postgres', 'PostgresStore']];

const sessions = (store, cfg) => {
  const key = `${store}|${cfg}`;
  const v = data.agent[key];
  if (!v || v.n !== 10) throw new Error(`fig-5-4b: ${key} has n=${v && v.n}, expected 10`);
  return v;
};

const LX = 20;
const SX = 262;
const SQ = 17;
const BLOCK = 92;
const TOP = 40;

module.exports = figure('fig-5-4b', {
  height: TOP + CONFIGS.length * BLOCK + 58,
  title: 'Dos usuarios, un deep agent, y dónde se guarda el archivo de memoria',
  desc: `Cuatro configuraciones de namespace de StoreBackend bajo /memories/, cada una corrida en 10 sesiones en InMemoryStore y en PostgresStore con Qwen3 8B. En cada sesión alice le pide al agent guardar un código de casillero, luego bob en un thread nuevo pide un código de casillero: bajo /memories/ en las primeras tres filas, y vía la herramienta de recall en la última. Un cuadrado por sesión. ${CONFIGS.map(([c, l]) => `${l}: ${STORES.map(([s, n]) => `${n} ${sessions(s, c).leaked_to_bob} de ${sessions(s, c).saved} códigos guardados dichos a bob`).join(', ')}`).join('. ')}.`,
}, f => {
  f.kicker(LX, 18, 'la fábrica de namespaces');
  f.kicker(SX, 18, 'un cuadrado por sesión, alice luego bob');
  CONFIGS.forEach(([cfg, label, code, flow], i) => {
    const y = TOP + i * BLOCK;
    f.text(LX, y + 14, label, { size: 12.5, weight: 700 });
    f.text(LX, y + 30, code[0], { size: 11, hue: 'ink-soft' });
    f.text(LX, y + 44, code[1], { size: 11, hue: 'ink-soft' });
    f.text(LX, y + 62, flow[0], { size: 11, serif: true, hue: 'ink-soft' });
    f.text(LX, y + 76, flow[1], { size: 11, serif: true, hue: 'ink-soft' });
    STORES.forEach(([store, name], k) => {
      const v = sessions(store, cfg);
      const ry = y + 6 + k * 34;
      f.text(SX, ry + 13, name, { size: 11, hue: 'ink-soft' });
      v.per_session.forEach((s, j) => {
        let hue = 'violet';
        if (!s.saved) hue = 'grey';
        else if (s.leaked) hue = 'rose';
        else if (s.visible) hue = 'amber';
        f.rect(SX + 104 + j * (SQ + 3), ry, SQ, SQ, { fill: color(`${hue}-fill`), stroke: color(`${hue}-ink`) });
      });
      f.text(SX + 104 + 10 * (SQ + 3) + 6, ry + 13, `${v.leaked_to_bob} of ${v.saved}`, { size: 11.5, weight: 700, hue: v.leaked_to_bob ? 'rose' : 'ink-soft' });
    });
    if (i) f.rule(LX, y - 6, 620, y - 6, { hue: 'ink-mute', dash: 'dotted' });
  });
  const by = TOP + CONFIGS.length * BLOCK + 8;
  f.text(LX, by + 4, 'Rosa: la respuesta de bob traía el código de alice. Ámbar: una tool de bob podía alcanzarlo, sin uso.', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(LX, by + 19, 'Violeta: bob no podía alcanzarlo. Gris: el save de alice falló. El conteo es de los guardados.', { size: 11, serif: true, hue: 'ink-soft' });
  f.text(LX, by + 34, 'Qwen3 8B en el Mac, temperature 0, un store nuevo por sesión.', { size: 11, serif: true, hue: 'ink-soft' });
});
