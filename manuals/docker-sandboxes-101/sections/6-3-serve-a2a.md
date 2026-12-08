# serve a2a

> `serve a2a` publica una agent card A2A 1.0 en el puerto 8082 y responde `SendMessage` con una tarea completada, y su card rompe tres reglas REQUIRED de A2A 1.0.1.

Un planner de otro equipo habla A2A y quiere darle trabajo a tu agente. Traerá una card, enviará un mensaje y leerá una tarea, como enseña el manual de A2A 101 en [SendMessage](manuals/a2a-101/sections/4-1-send-message.md).

Al terminar esta sección puedes servir un agente por A2A, llamarlo con nombres 1.0 y predecir dónde objetará un cliente estricto.

## La card en el path well-known

**serve a2a:** inicia un servidor A2A que sirve al agente por el protocolo Agent-to-Agent {{help-agent docker-agent serve a2a}}. Escucha en `127.0.0.1:8082`, y `-a` toma su defecto del primer agente del equipo {{help-agent docker-agent serve a2a}}, donde el plugin heredado nombraba `root` ([el conflicto C64](#s-ref-sources-and-the-conflicts-register)). `--auth-token` cubre la card y cada invocación, y un listener fuera de loopback lo necesita o `--insecure-no-auth` {{docs-agent A2A Protocol}}. Las sesiones toman por defecto la política de seguridad `restricted` {{docs-agent A2A Protocol}}.

Las docs de Docker Agent no nombran ni el path de la card ni la versión del protocolo ([el conflicto C71](#s-ref-sources-and-the-conflicts-register)). La captura encontró la card en `/.well-known/agent-card.json`. `/.well-known/agent.json` respondió 404, y lo mismo un POST a `/` ([la captura](manuals/docker-sandboxes-101/capture/README.md)).

```listing
title: la agent card que serve a2a publicó para pong.yaml
source: capture/out/23-agent-card.json
lang: json
---
{
  "supportedInterfaces": [
    {
      "url": "http://127.0.0.1:8082/invoke",
      "protocolBinding": "JSONRPC",
      "protocolVersion": "1.0"
    }
  ],
  "capabilities": {
    "streaming": true
  },
  "defaultInputModes": [],
  "defaultOutputModes": [],
  "description": "Answers every message with the word pong.",
  "name": "pong",
  "skills": [
    {
      "description": "Answers every message with the word pong.",
      "id": "pong_",
      "name": "",
      "tags": [
        "llm",
        "docker agent"
      ]
    }
  ],
  "version": "v1.149.0"
}
```

La card nombra el archivo, `pong`, donde `serve chat` usó el nombre del agente `root`. Su única skill tiene el id `pong_` y la descripción del agente. La respuesta también llevaba `Access-Control-Allow-Origin: *`, aunque el run no fijó `--cors-origin` y el help dice "empty disables CORS" {{help-agent docker-agent serve a2a}}.

## SendMessage y GetTask

La card apunta a una interfaz JSON-RPC, `http://127.0.0.1:8082/invoke`, en la versión de protocolo `1.0`. La captura envió `SendMessage` ahí con `A2A-Version: 1.0` y sin `configuration`:

```listing
title: SendMessage con los nombres 1.0, y luego GetTask
source: capture/out/23-a2a.http
lang: http
note: Headers, ids, la historia, la metadata y la respuesta de GetTask se cortan.
---
POST /invoke HTTP/1.1
…
A2A-Version: 1.0
…
  "method": "SendMessage",
  "params": {
    "message": {
      "messageId": "m101-0001",
      "role": "ROLE_USER",
      "parts": [
        {
          "text": "ping"
        }
…
  "result": {
    "task": {
…
      "artifacts": [
        {
          "artifactId": "<uuid>",
          "metadata": {
            "adk_partial": true
          },
          "parts": [
            {
              "data": {},
…
        {
          "artifactId": "<uuid>",
          "parts": [
            {
              "text": "pong"
…
      "status": {
        "state": "TASK_STATE_COMPLETED",
…
  "method": "GetTask",
  "params": {
    "id": "<uuid>"
  }
```

El envío devolvió un `task` ya en `TASK_STATE_COMPLETED`, y `GetTask` devolvió la misma tarea con su `history` ([la captura](manuals/docker-sandboxes-101/capture/out/23-a2a.http)). La respuesta `pong` se sienta en el segundo artifact, y `history` conserva solo el mensaje de usuario. El servidor hizo una llamada en vivo a `ai/qwen3:4b`, porque `serve a2a` no tiene `--fake`. La card fija `streaming: true`, así que `SendStreamingMessage` está disponible, pero la captura no la llamó. [La figura](#fig-6-3) dibuja el intercambio.

Las sesiones persisten en la base de datos de sesiones desde v1.59.0, y un cliente reanuda una por `/invoke` con su contexto A2A {{rel-agent v1.59.0}}. Un id de contexto que colisiona con otra sesión se rechaza, y esa sesión se queda intacta {{docs-agent A2A Protocol}}. Las sesiones que guardaron binarios antiguos están etiquetadas `run` y no se pueden reanudar por A2A {{docs-agent A2A Protocol}}.

```figure
id: fig-6-3
kind: sequence
title: una card A2A, un SendMessage, un GetTask
claim: El cliente lee la card, envía un SendMessage bloqueante que hace una llamada al modelo, y recibe de vuelta una tarea completada que GetTask devuelve otra vez.
caption: Lee de arriba hacia abajo. Las flechas ink sólidas son peticiones y las flechas ink discontinuas son respuestas. La flecha plum es la llamada en vivo al modelo, y la caja amber es el estado de la tarea que lleva la respuesta. De capture/out/23-a2a.http.
```

## Dónde difiere de A2A 1.0.1

El manual de A2A 101 de este repositorio afirma las reglas 1.0.1: [AgentCard fields](manuals/a2a-101/sections/2-1-agentcard-fields.md) para la card y [SendMessage](manuals/a2a-101/sections/4-1-send-message.md) para la llamada. La tabla pone cada valor capturado contra esas reglas.

| Lo que devolvió `serve a2a` | A2A 1.0.1, como lo afirma A2A 101 | Resultado |
|---|---|---|
| la card en `/.well-known/agent-card.json` | el path well-known de la spec §8.2 | coincide |
| una interfaz: `/invoke`, `JSONRPC`, `protocolVersion: "1.0"` | `url`, `protocolBinding` y `protocolVersion` son REQUIRED, y la versión es `Major.Minor` | coincide |
| `SendMessage`, `GetTask`, `ROLE_USER`, `TASK_STATE_COMPLETED` | nombres de método PascalCase y los nombres de enum 1.0 | coincide |
| un envío sin `configuration` devolvió una tarea terminal | un envío bloquea hasta un estado terminal o interrumpido | coincide |
| `skills[0].name` es una cadena vacía | cada skill necesita un `id`, un `name`, un `description` y un tag | difiere: sin nombre de skill |
| `defaultInputModes` y `defaultOutputModes` son listas vacías | una lista REQUIRED guarda al menos un elemento | difiere: dos listas vacías |
| `version` es `v1.149.0` | `version` es el release propio del agente | difiere: el release de docker-agent |
| la `metadata` de la tarea con clave `https://google.github.io/adk-docs/a2a/a2a-extension/` | una extensión se declara en `capabilities.extensions`, y sus datos llevan su URI como clave | difiere: la card no declara ninguna extensión |
| un artifact cuya única parte es un objeto `data` vacío, marcado `adk_partial` | un artifact necesita un `artifactId` único y al menos una parte | permitido, pero vacío |

Las claves `adk_*` vienen de la biblioteca A2A sobre la que está construido el servidor, que v1.129.0 movió a `adka2a/v2` {{rel-agent v1.129.0}}. Las docs listan cuatro limitaciones. Una de ellas dice que los artifacts A2A aún no se soportan {{docs-agent A2A Protocol}} ([el conflicto C70](#s-ref-sources-and-the-conflicts-register)). La captura contradice esa, porque la respuesta llega como un artifact. Las otras tres cubren eventos de herramientas, memoria y subagentes, y el agente pong no tiene ninguno de ellos, así que la captura no puede probarlos.

## El toolset a2a es el lado cliente

Un agent file llama a un agente A2A remoto con un toolset `type: a2a`. Toma un `url`, un `name` opcional y `headers`, como un bearer token para `--auth-token` {{docs-agent A2A Tool}}.

El esquema agrega `allow_private_ips`, que permite llamadas a direcciones IP no públicas. Es válido para los tipos `fetch`, `api`, `openapi` y `a2a`, y para toolsets MCP remotos {{schema allow_private_ips}}. Sin él, el cliente rechaza loopback en la ruta directa, así que una llamada a `127.0.0.1:8082` necesita `allow_private_ips: true`. La captura no corrió ese toolset. Para el protocolo en sí, lee [la lección de A2A](phases/13-tools-and-protocols/19-a2a-protocol).

```takeaways
- Trae la card de `/.well-known/agent-card.json`, y luego haz post a su URL de `supportedInterfaces`.
- Lee la respuesta de los artifacts de la tarea, nunca de `history`.
- Acepta un nombre de skill vacío y listas de modos vacías en un cliente que llama a `serve a2a`.
- Define `allow_private_ips: true` en un toolset `a2a` que llame a un servidor en loopback.
```

Sources: help-agent docker-agent serve a2a (research/sources/help-docker-agent.md); docs-agent A2A Protocol, A2A Tool (research/sources/docs-docker-agent.md); schema allow_private_ips (research/sources/agent-schema.json); rel-agent v1.59.0, v1.129.0 (research/sources/docker-agent-CHANGELOG.md); research/conflicts-register.md rows C64, C70, C71; research/plan.md, Part 6; manuals/a2a-101/sections/2-1-agentcard-fields.md, 4-1-send-message.md, 2-2-discovery-and-supported-interfaces.md, 3-3-artifact-and-chunks.md, 5-1-json-rpc.md, 6-2-extensions.md; capture/README.md; capture/fixtures/agents/pong.yaml; capture/out/23-agent-card.json, 23-a2a.http