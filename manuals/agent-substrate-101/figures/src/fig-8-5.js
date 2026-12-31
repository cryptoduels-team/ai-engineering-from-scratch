'use strict';

const { figure } = require('../../../_shared/figkit.js');

const rows = [
  { does: 'SuspendActor cuando se lo pides', detail: ['sin temporizador idle: RUNNING en 60 de 60'], add: 'la decisión de suspender', how: ['kagent suspende tras cada turno'], hue: 'plum' },
  { does: 'un número fijo de workers', detail: ['un pool lleno regresa 503 tras 5 s'], add: 'un autoscaler', how: ['según slots de worker libres, no según CPU'], hue: 'grey' },
  { does: 'CRASHED cuando una sandbox muere', detail: ['un exit de proceso deja al actor RUNNING'], add: 'una probe de procesos muertos', how: ['vigila el upstream connect error'], hue: 'grey' },
  { does: 'un router y un Postgres', detail: ['un egress gateway, dos ate-api-server'], add: 'failover', how: ['un standby de base de datos, más routers'], hue: 'grey' },
  { does: 'un key pool y tres comandos', detail: ['añade, activa y elimina una key JWT'], add: 'el cron de rotación', how: ['ningún componente rota la key'], hue: 'grey' },
  { does: 'un ingress allowlist', detail: ['un cliente listado llega a cada actor'], add: 'aislamiento entre inquilinos', how: ['fuera de Substrate en v1.0.0'], hue: 'grey' },
];

module.exports = figure('fig-8-5', {
  height: 408,
  title: 'Quién hace cada trabajo en v1.0.0',
  desc: 'Seis trabajos en filas. A la izquierda está lo que Substrate hace en v1.0.0: suspende cuando se lo pides, mantiene un número fijo de workers, marca crashed un actor cuando su sandbox muere, corre un router y una base de datos, ofrece comandos de key, y mantiene un ingress allowlist. A la derecha está lo que el operador o el harness deben añadir para cada uno.',
}, f => {
  f.kicker(20, 20, 'Substrate hace');
  f.kicker(340, 20, 'tú añades');
  rows.forEach((row, index) => {
    const y = 30 + index * 62;
    f.box({ x: 20, y, w: 290, h: 52, hue: 'blue', title: row.does, sub: row.detail });
    f.box({ x: 340, y, w: 280, h: 52, hue: row.hue, title: row.add, sub: row.how });
    f.rule(310, y + 26, 340, y + 26, { hue: 'ink-mute', dash: 'dotted' });
  });
});
