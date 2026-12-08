'use strict';

const { figure, color } = require('../../../_shared/figkit.js');

module.exports = figure('fig-6-6', {
  height: 376,
  title: 'El compose.yaml de la capture con un modelo y un gateway',
  desc: 'El elemento models de nivel superior declara llm con model ai/qwen3:4b, y Compose le pide a Docker Model Runner que lo baje y lo configure. Dentro del proyecto Compose m101, el servicio printer sobre alpine:3.22 ata llm con endpoint_var LLM_URL y model_var LLM_MODEL, y recibe LLM_MODEL=ai/qwen3:4b y LLM_URL=http://model-runner.docker.internal/v1/. Su GET a LLM_URL seguido de models responde 200 con la lista de modelos. El servicio mcp-gateway corre docker/mcp-gateway con --transport=streaming --port=8811 y use_api_socket true, no arranca ningún servidor, imprime un bearer token y responde 401 Unauthorized a la petición del printer sin ese token.',
}, f => {
  const models = f.box({ x: 20, y: 30, w: 250, h: 50, hue: 'plum', title: 'models: llm', sub: 'model: ai/qwen3:4b' });
  const runner = f.box({ x: 400, y: 30, w: 220, h: 50, hue: 'plum', title: 'Docker Model Runner', sub: 'model-runner.docker.internal' });
  f.arrow(models.right(), [runner.x - 1, models.cy], { style: 'call', label: 'bajar, configurar', labelSize: 11 });

  f.rect(10, 118, 360, 246, { stroke: color('ink-mute'), dash: 'dashed' });
  f.kicker(20, 110, 'proyecto compose m101');
  const printer = f.box({ x: 20, y: 130, w: 340, h: 74, hue: 'grey', title: 'printer, alpine:3.22', sub: ['LLM_MODEL=ai/qwen3:4b', 'LLM_URL=http://model-runner.docker.internal/v1/'] });
  f.arrow([250, models.y + models.h], [250, printer.y - 1], { style: 'call', label: 'endpoint_var, model_var', labelSize: 11 });
  f.path(`M${printer.x + printer.w} 150 H560 V${runner.y + runner.h + 1}`, { style: 'call' });
  f.text(455, 144, 'GET LLM_URL models: 200', { size: 11, anchor: 'middle', knock: true });

  const gateway = f.box({ x: 20, y: 264, w: 340, h: 86, hue: 'olive', title: 'mcp-gateway, docker/mcp-gateway', sub: ['--transport=streaming --port=8811', 'use_api_socket: true, sin servidor', 'imprime un bearer token, 0 tools'] });
  f.arrow([190, printer.y + printer.h], [190, gateway.y - 1], { style: 'fail', label: '401 Unauthorized', labelSize: 11 });
  const api = f.box({ x: 450, y: 264, w: 170, h: 86, hue: 'grey', title: 'Docker Engine API', sub: ['el socket del host', 'sin servidor arrancado'] });
  f.arrow(gateway.right(), [api.x - 1, gateway.cy], { style: 'call', label: 'API socket', labelSize: 11 });
});
