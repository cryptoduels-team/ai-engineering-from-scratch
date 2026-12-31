'use strict';

const { figure } = require('../../../_shared/figkit.js');

const rows = [
  { seen: '503 tras 5.06 s', body: ['no worker has room for the actor'], cause: 'pool lleno', why: ['cada worker reservado'], hue: 'violet', fix: 'libera un worker', how: ['suspend, o añade workers'] },
  { seen: '503 en 0.07 s', body: ['AssignWorker prerequisite not met'], cause: 'actor CRASHED', why: ['solo SUSPENDED reanuda'], hue: 'amber', fix: 'revierte el actor', how: ['kubectl ate revert actor'] },
  { seen: '500 en 0.08 s', body: ['error resuming actor lab-c/x1'], cause: 'sin copia local', why: ['perdida antes de subir'], hue: 'teal', fix: 'revierte el actor', how: ['se pierden las llamadas', 'posteriores'] },
  { seen: 'timeout, luego 500', body: ['error resuming actor lab-e/e-run'], cause: 'Postgres fuera', why: ['la fila no es legible'], hue: 'teal', fix: 'restaura Postgres', how: ['reanudar tarda 27 s'] },
  { seen: '503 tras 3 a 5 s', body: ['actor lab-e/e-run unavailable'], cause: 'sin ate-api-server', why: ['router sin respuesta'], hue: 'blue', fix: 'revisa sus pods', how: ['luego revisa Postgres'] },
  { seen: '503 en 0.06 s', body: ['upstream connect error', 'reason: connection termination'], cause: 'proceso salió', why: ['estado queda RUNNING'], hue: 'green', fix: 'suspend, luego revert', how: ['usa --mode sync'] },
];

module.exports = figure('fig-8-3', {
  height: 420,
  title: 'De una petición fallida a su causa',
  desc: 'Seis peticiones fallidas en filas. Cada fila da el código de estado, el retardo y el cuerpo de la respuesta que vio el cliente, luego la causa que probaron nuestras runs, y luego el arreglo. Dos filas tienen un 500 y cuatro tienen un 503, y el retardo y el cuerpo las distinguen.',
}, f => {
  f.kicker(20, 20, 'lo que vio el cliente');
  f.kicker(262, 20, 'causa');
  f.kicker(450, 20, 'arreglo');
  rows.forEach((row, index) => {
    const y = 30 + index * 64;
    const h = 54;
    f.box({ x: 20, y, w: 226, h, hue: 'rose', title: row.seen, sub: row.body });
    f.box({ x: 262, y, w: 172, h, hue: row.hue, title: row.cause, sub: row.why });
    f.box({ x: 450, y, w: 170, h, hue: 'grey', title: row.fix, sub: row.how, titleSize: 11.5 });
    f.arrow([246, y + h / 2], [261, y + h / 2], {});
    f.arrow([434, y + h / 2], [449, y + h / 2], {});
  });
});
