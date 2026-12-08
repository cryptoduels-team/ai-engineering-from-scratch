'use strict';

const { figure } = require('../../../_shared/figkit.js');

const callers = [
  { title: 'docker-agent', sub: 'proceso del host', hue: 'violet', url: 'http://localhost:12434', note: 'TCP habilitado en el puerto 12434' },
  { title: 'printer', sub: 'servicio Compose', hue: 'grey', url: 'http://model-runner.docker.internal', note: 'inyectado como LLM_URL con /v1/' },
  { title: 'container', sub: 'Docker Engine', hue: 'grey', url: 'http://172.17.0.1:12434', note: 'de los docs, sin capture', dash: 'dashed' },
  { title: 'socket client', sub: 'host, Docker socket', hue: 'grey', url: 'http://localhost/exp/vDD4.40', note: 'endpointHost en model status' },
  { title: 'docker-agent', sub: 'dentro de una sandbox', hue: 'blue', url: 'http://host.docker.internal:12434', note: 'a través del proxy de la sandbox' },
];

module.exports = figure('fig-6-5', {
  height: 372,
  title: 'Cinco base URLs para un solo Docker Model Runner',
  desc: 'Izquierda: cinco llamadores de Docker Model Runner. docker-agent en el host usa http://localhost:12434 una vez habilitado el TCP del host. El servicio Compose printer recibe http://model-runner.docker.internal, inyectado como LLM_URL con el path /v1/. Un container en Docker Engine usa http://172.17.0.1:12434, de los docs y sin capture. Un proceso del host que habla con el Docker socket llega a http://localhost/exp/vDD4.40, el endpointHost de docker model status. docker-agent dentro de una sandbox usa http://host.docker.internal:12434 a través del proxy de la sandbox. Derecha: el runner con llama.cpp b9879-metal y ai/qwen3:4b, y lo que sigue a la base URL: los prefijos de path /engines/v1/ para OpenAI, /engines/llama.cpp/v1/ con el nombre del engine, y /v1/, los endpoints completos /anthropic/v1/messages y /v1/messages para Anthropic, y el prefijo /api/ para Ollama. Ningún path revisa credenciales.',
}, f => {
  const runner = f.box({
    x: 430, y: 30, w: 190, h: 280, hue: 'plum', title: 'Docker Model Runner', align: 'left',
    sub: ['llama.cpp b9879-metal', 'model ai/qwen3:4b', 'paths tras la base URL:', '/engines/v1/ OpenAI', '/engines/llama.cpp/v1/', '/v1/ status endpoint', '/anthropic/v1/messages', '/v1/messages, ejemplos', '/api/ Ollama'],
  });
  callers.forEach((caller, index) => {
    const box = f.box({ x: 20, y: 30 + index * 58, w: 150, h: 44, hue: caller.hue, dash: caller.dash, title: caller.title, sub: caller.sub });
    f.arrow(box.right(), [runner.x - 1, box.cy], { style: 'call', label: caller.url, labelSize: 11, note: caller.note });
  });
  f.box({ x: 20, y: 324, w: 600, h: 34, hue: 'grey', dash: 'dashed', title: 'ningún path revisa credenciales: cualquier cliente del puerto puede correr modelos', titleSize: 11.5, weight: 400 });
});
