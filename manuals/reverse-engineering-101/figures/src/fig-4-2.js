'use strict';

const { figure } = require('../../../_shared/figkit.js');

const entries = [
  ['project/ home/ tmp/ cache/ config/ data/', 'rea-project importado con -readOnly -deleteProject · HOME, tmpdir y cachés privados', 'violet'],
  ['target-01b5d08b08fb.bin', 'copia de ledger-arm64-O1, hasheada al copiar · el document de Ghidra', 'green'],
  ['session.json', 'transport, endpoint_path, token, run_id, target_sha256, provider_version, profile_digest', 'violet'],
  ['bridge.sock', 'socket Unix ligado por el bridge, modo rw-------, un cliente aceptado', 'violet'],
  ['ownership.json', 'registro de propiedad del proceso para una cancelación verificada', 'violet'],
  ['ghidra.log · script.log', 'los archivos -log y -scriptlog de analyzeHeadless', 'violet'],
];

module.exports = figure('fig-4-2', {
  height: 426,
  title: 'La raíz privada de runtime de una sesión de Ghidra',
  desc: 'Un directorio con el nombre rea-ghidra- más un sufijo aleatorio, creado por GhidraClient start() y borrado tras close_binary. Contiene seis directorios de Ghidra, la copia hasheada del objetivo con nombre target-01b5d08b08fb.bin, el descriptor session.json con siete claves, el socket Unix bridge.sock, ownership.json y los archivos ghidra.log y script.log.',
}, f => {
  f.kicker(20, 18, 'raíz de sesión · un directorio por start()');
  f.box({ x: 20, y: 26, w: 600, h: 50, hue: 'violet', title: 'rea-ghidra-<random>', sub: 'creado por GhidraClient start(), borrado tras close_binary' });
  f.rule(40, 76, 40, 392, { hue: 'violet' });
  entries.forEach(([title, sub, hue], index) => {
    const y = 100 + index * 54;
    f.rule(40, y + 22, 58, y + 22, { hue: 'violet' });
    f.box({ x: 60, y, w: 560, h: 44, hue, title, sub, align: 'left', titleSize: 12 });
  });
});