# Campos de AgentCard

> Un `AgentCard` tiene 14 campos, ocho de ellos REQUIRED, y juntos dicen qué ofrece un agente, dónde alcanzarlo y qué exige.

El planner está a punto de delegar su primera ejecución de pruebas en `test-runner`, un agente que solo conoce como `localhost:41241`. Su primera petición es un `GET` de un documento JSON.

Al terminar esta sección puedes leer cualquier agent card campo por campo y decir qué campos debe llevar una card válida.

## La card y sus campos REQUIRED

**Agent card:** un documento de metadata JSON que publica un servidor A2A. Describe la identidad, las capabilities, las skills, el endpoint de servicio y los requisitos de autenticación del servidor {{spec §2.2}}. Todo servidor A2A debe poner una Agent Card a disposición {{spec §8.1}}.

El mensaje proto `AgentCard` tiene 14 campos, y ocho son REQUIRED: `name`, `description`, `supportedInterfaces`, `version`, `capabilities`, `defaultInputModes`, `defaultOutputModes` y `skills` {{proto AgentCard}}. Un campo REQUIRED debe estar presente y establecido en todo mensaje válido {{spec §5.7}}.

Cuatro de esos campos son listas, y una lista obligatoria debe contener al menos un elemento {{spec §5.7}}. El ejemplo de firma de §8.4.1 mantiene una lista `skills` vacía de todos modos {{spec §8.4.1}}. Ese es el [conflicto D19](#s-ref-sources), abierto como [issue #2122](https://github.com/a2aproject/A2A/issues/2122). Las cards reales siguen §5.7.

[La figura](#fig-agent-card-fields) ordena la card completa de `test-runner` en cuatro grupos: quién es, dónde alcanzarlo, qué exige y qué ofrece. De los campos de identidad, `version` es la versión propia del agente, y [cards extendidas y firmas](#s-extended-cards-and-signatures) cubre `signatures`.

```figure
id: fig-agent-card-fields
kind: structure
title: la agent card de test-runner, campo por campo
claim: Un `GET` devuelve lo que un cliente necesita antes de su primer mensaje: quién es el agente, dónde alcanzarlo, qué exige y qué ofrece.
caption: Cada fila es un campo de la card, agrupado por la pregunta que responde. Un punto marca un campo que el proto hace REQUIRED, y las filas discontinuas son campos opcionales que esta card deja fuera. From capture/out/01-agent-cards.http.
```

## Qué ofrece: skills y modes

**Skill:** una entrada en `skills`, una unidad de trabajo que el agente dice que puede hacer. Cada skill necesita un `id`, un `name`, una `description` y al menos una entrada en `tags` {{spec §5.7}}. Los `examples` opcionales guardan prompts de muestra, y una skill puede llevar sus propios modes y `securityRequirements` {{proto AgentSkill}}.

```listing
title: la única skill de la card de test-runner
source: capture/out/01-agent-cards.http
lang: json
note: El array skills de la primera card del archivo, completo.
---
  "skills": [
    {
      "id": "run-tests",
      "name": "Run tests",
      "description": "Run the test suite of a repository at one commit and report each failure with its log.",
      "tags": [
        "ci",
        "tests"
      ],
      "examples": [
        "Run the unit tests for payments-api at commit 9f3c2e1"
      ]
    }
  ]
```

Ningún campo de `SendMessageRequest` ni de `Message` nombra una skill {{proto SendMessageRequest}}, y el proto trata la lista como en su mayor parte descriptiva {{proto AgentCard}}.

**Mode:** un media type que nombra contenido que un agente acepta o produce, como `text/plain` {{proto AgentCard}}. Las listas REQUIRED `defaultInputModes` y `defaultOutputModes` aplican a todas las skills, y una skill las sobrescribe con sus propios `inputModes` y `outputModes`. La card de `code-reviewer` estrecha la entrada de su skill `review-diff` a `text/x-diff` y `text/plain`.

## Dónde alcanzarlo: supportedInterfaces

**Interface:** una entrada en `supportedInterfaces`, una URL con el binding y la versión de protocolo que se habla allí. Sus campos `url`, `protocolBinding` y `protocolVersion` son REQUIRED, y `tenant` es opcional {{proto AgentInterface}}. El orden importa: la lista está ordenada, y la primera entrada es la preferida {{proto AgentCard}}.

```listing
title: las dos interfaces de test-runner, JSON-RPC primero
source: capture/out/01-agent-cards.http
lang: json
note: El array supportedInterfaces de la primera card del archivo, completo.
---
  "supportedInterfaces": [
    {
      "url": "http://localhost:41241/a2a/jsonrpc",
      "protocolBinding": "JSONRPC",
      "protocolVersion": "1.0"
    },
    {
      "url": "http://localhost:41241/a2a/rest",
      "protocolBinding": "HTTP+JSON",
      "protocolVersion": "1.0"
    }
  ],
```

El proto nombra tres bindings estándar: `JSONRPC`, `GRPC` y `HTTP+JSON` {{proto AgentInterface}}. El campo `protocolVersion` es la versión de A2A que se habla en esa URL, como `Major.Minor` {{spec §3.6}}. [Los headers de versión y de extensión](#s-version-and-extension-headers) cubren el header `A2A-Version` que le corresponde.

En producción, cada URL debe ser una URL HTTPS absoluta válida {{proto AgentInterface}}, y el kit usa `http://localhost` en una sola máquina. La spec no dice qué forma toma una entrada `GRPC`. La muestra del SDK de referencia escribe un host y un puerto simples {{sdk samples/hello_world_agent.py}} ([conflicto D34](#s-ref-sources)).

## Qué exige: capabilities y seguridad

**Capability:** un flag en el objeto REQUIRED `capabilities` que enciende una parte opcional del protocolo: `streaming`, `pushNotifications` o `extendedAgentCard` {{proto AgentCapabilities}}. Un flag ausente cuenta igual que `false` {{spec §3.3.4}}, y [descubrimiento](#s-discovery-and-supported-interfaces) lista las operaciones que permite cada flag. El mismo objeto lista `extensions` por `uri`, y [extensiones](#s-extensions) cubre esa lista.

Los `securitySchemes` y `securityRequirements` opcionales dicen qué credenciales necesita una llamada {{proto AgentCard}}. La card de `test-runner` no fija ninguno, y [esquemas de seguridad](#s-security-schemes-and-in-task-authorization) lee el esquema bearer en la card de `deployer`.

En 1.0, cinco campos de primer nivel de la card 0.3 pasaron a `supportedInterfaces` y `capabilities` {{docs whats-new-v1}}, y [de 0.3 a 1.0](#s-from-0-3-to-1-0) mapea cada uno. Los pasos de migración de §A.2.1 todavía usan un campo de card `protocolVersions` {{spec §A.2.1}}, que el proto 1.0 no tiene ([conflicto D8](#s-ref-sources)). [PR #2165](https://github.com/a2aproject/A2A/pull/2165) lo arregló en main después de v1.0.1, aún sin publicar. La card de ejemplo de §8.5 todavía usa `security` donde el proto tiene `securityRequirements` {{spec §8.5}} {{proto AgentCard}} ([conflicto D6](#s-ref-sources)). [PR #2046](https://github.com/a2aproject/A2A/pull/2046) arregló esa muestra en main, aún sin publicar.

```takeaways
- Toma el endpoint preferido de la primera entrada de `supportedInterfaces`, nunca de un `url` de primer nivel.
- Rechaza una card que carece de un campo REQUIRED o deja una lista REQUIRED vacía.
- Elige un agente por sus skills y sus modes.
```

Sources: spec §2.2, §3.3.4, §3.6, §5.7, §8.1, §8.4.1, §8.5, §A.2.1 (research/sources/specification.md); proto AgentCard, AgentProvider, AgentSkill, AgentInterface, AgentCapabilities, SendMessageRequest (research/sources/a2a.proto); docs/whats-new-v1.md at v1.0.1; sdk samples/hello_world_agent.py; capture/out/01-agent-cards.http