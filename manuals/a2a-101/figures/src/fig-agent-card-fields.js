'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

const groups = [
  ['Quién es', 'identidad, más prueba de quién la publicó', [
    ['name', true, ['"test-runner"']],
    ['description', true, ['"Checks out a commit, runs its test suite in a', 'clean container, and streams the log."']],
    ['provider', false, ['organization "Platform Team", url "https://ci.example.com"']],
    ['version', true, ['"2.3.0"'], 'la release del agente, no la versión del protocolo'],
    ['documentationUrl', false, null],
    ['iconUrl', false, null],
    ['signatures', false, null, 'deployer firma su tarjeta (sección 2.3)'],
  ]],
  ['Dónde contactarlo', 'en orden, y la primera entrada es la preferida', [
    ['supportedInterfaces', true, ['[0] JSONRPC, "1.0", http://localhost:41241/a2a/jsonrpc', '[1] HTTP+JSON, "1.0", http://localhost:41241/a2a/rest']],
  ]],
  ['Qué exige', 'un flag ausente cuenta igual que false', [
    ['capabilities', true, ['streaming true, pushNotifications true']],
    ['securitySchemes', false, null],
    ['securityRequirements', false, null, 'así las llamadas no piden credenciales'],
  ]],
  ['Qué ofrece', 'media types, y skills que describen el trabajo', [
    ['defaultInputModes', true, ['"text/plain", "application/json"']],
    ['defaultOutputModes', true, ['"text/plain", "application/json"']],
    ['skills', true, ['[0] id "run-tests", name "Run tests",', 'tags "ci", "tests"'], 'más una descripción y un ejemplo'],
  ]],
];

module.exports = figure('fig-agent-card-fields', {
  height: 556,
  title: 'La tarjeta de agente de test-runner, campo a campo',
  desc: 'La tarjeta de agente que test-runner sirve en /.well-known/agent-card.json, dibujada como filas bajo cuatro encabezados que aparecen uno tras otro. Quién es: name, description, provider y version, con documentationUrl, iconUrl y signatures sin definir. Dónde contactarlo: dos supportedInterfaces, JSON-RPC primero y HTTP+JSON segundo. Qué exige: capabilities con streaming y pushNotifications en true, y sin campos de seguridad. Qué ofrece: modos text/plain y application/json y la skill run-tests. Un punto marca cada campo REQUIRED.',
}, f => {
  f.box({ x: 20, y: 10, w: 600, h: 40, hue: 'blue', title: 'tarjeta de agente de test-runner', sub: 'GET http://localhost:41241/.well-known/agent-card.json', align: 'left' });
  let y = 58;
  groups.forEach(([kicker, note, rows], index) => {
    f.beat(index + 1);
    f.rect(20, y, 600, 24, { hue: 'blue' });
    f.kicker(32, y + 16, kicker, { hue: 'blue' });
    f.text(204, y + 16, note, { size: 11, serif: true, hue: 'ink-soft' });
    y += 24;
    for (const [field, required, values, aside] of rows) {
      const lines = values || ['sin definir'];
      const h = lines.length > 1 ? 36 : 22;
      if (values) f.rect(20, y, 600, h, { fill: color('paper'), stroke: color('panel-edge') });
      else f.rect(20, y, 600, h, { fill: color('paper'), stroke: color('ink-mute'), dash: 'dashed' });
      if (required) f.dot(30, y + 11, { r: 3, hue: 'blue' });
      f.text(40, y + 15, field, { size: 12, weight: required ? 700 : undefined, hue: values ? undefined : 'ink-mute' });
      lines.forEach((line, lineIndex) => f.text(204, y + 15 + lineIndex * 15, line, { size: 11, hue: values ? undefined : 'ink-mute' }));
      if (aside) f.text(610, y + 15 + (lines.length - 1) * 15, aside, { size: 11, serif: true, hue: 'ink-soft', anchor: 'end' });
      y += h;
    }
    y += 6;
  });
  f.beat(0);
  f.dot(30, y + 12, { r: 3, hue: 'blue' });
  f.text(40, y + 16, 'REQUIRED en el proto AgentCard', { size: 11, serif: true, hue: 'ink-soft' });
  f.rect(250, y + 5, 26, 14, { fill: color('paper'), stroke: color('ink-mute'), dash: 'dashed' });
  f.text(284, y + 16, 'opcional, y sin definir en esta tarjeta', { size: 11, serif: true, hue: 'ink-soft' });
});
