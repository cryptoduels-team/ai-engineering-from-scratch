# El legado de FIPA-ACL y los actos de habla

> Antes de MCP, antes de A2A, existió FIPA-ACL. En 2000, la Foundation for Intelligent Physical Agents (FIPA, que en 2005 pasó a ser un comité de estándares de la IEEE Computer Society) ratificó un lenguaje de comunicación de agentes con veinte performativas, dos lenguajes de contenido y un conjunto de protocolos de interacción — contract net, subscribe/notify, request-when. Desapareció de la industria porque la sobrecarga de las ontologías era demasiado pesada para la web, pero el resurgimiento de los sistemas multiagente impulsado por los LLM está reimplementando en silencio las mismas ideas sin la semántica formal: los contratos JSON ocupan el lugar de las performativas, y el lenguaje natural, el de las ontologías. Esta lección lee FIPA-ACL en serio para que puedas ver qué decisiones de protocolo de 2026 son reinvención, cuáles son novedad y dónde va la ola actual a redescubrir problemas que los años 2000 ya resolvieron.

**Tipo:** Aprender
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 16 · 01 (Por qué multiagente)
**Tiempo:** ~60 minutos

## Problema

El panorama de protocolos de agentes en 2026 está muy concurrido: MCP para herramientas, A2A para agentes, ACP para auditoría empresarial, ANP para confianza descentralizada, NLIP para contenido en lenguaje natural, más CA-MCP y dos docenas de propuestas de investigación. Cada especificación se anuncia como fundacional.

La lectura honesta es que la mayoría están redescubriendo un árbol de decisiones muy específico de hace veinte años. La teoría de los actos de habla de Austin (1962) y Searle (1969) nos dio "los enunciados son acciones". KQML (1993) lo convirtió en un protocolo de cable. FIPA-ACL (ratificado en 2000) produjo la estandarización de referencia: veinte performativas, lenguajes de contenido SL0/SL1, protocolos de interacción para contract-net y subscribe-notify. JADE y JACK eran las plataformas de referencia en Java. El esfuerzo se desvaneció hacia 2010 porque la sobrecarga de las ontologías era demasiado pesada y la web estaba ganando.

Cuando miras el `tools/call` de MCP, el ciclo de vida de tareas de A2A o el almacén de contexto compartido de CA-MCP, estás mirando un refrito, más blando y nativo de JSON, de las decisiones de FIPA. Conocer el legado te dice dos cosas: qué "innovaciones" nuevas son en realidad reinvenciones, y qué viejos modos de fallo redescubrirán las nuevas especificaciones.

## Concepto

### Los actos de habla, en un párrafo

Austin observó que algunas oraciones no describen el mundo — lo cambian. "Prometo." "Solicito." "Declaro." A estas las llamó enunciados performativos. Searle formalizó cinco categorías: asertivo, directivo, comisivo, expresivo y declarativo. KQML (Finin et al., 1993) hizo esto operativo para agentes de software: un mensaje es una performativa (la acción) más un contenido (de qué trata la acción). FIPA-ACL subsanó los huecos de KQML y estandarizó en torno a veinte performativas.

### Las veinte performativas de FIPA (lista parcial)

| Performativa | Intención |
|---|---|
| `inform` | "Te digo que P es verdadera" |
| `request` | "Te pido que hagas X" |
| `query-if` | "¿Es P verdadera?" |
| `query-ref` | "¿Cuál es el valor de X?" |
| `propose` | "Propongo que hagamos X" |
| `accept-proposal` | "Acepto la propuesta" |
| `reject-proposal` | "Rechazo la propuesta" |
| `agree` | "Me comprometo a hacer X" |
| `refuse` | "Me niego a hacer X" |
| `confirm` | "Confirmo que P es verdadera" |
| `disconfirm` | "Niego P" |
| `not-understood` | "Tu mensaje no se pudo interpretar" |
| `cfp` | "Llamada a propuestas sobre X" |
| `subscribe` | "Notifícame cuando cambie X" |
| `cancel` | "Cancela el X en curso" |
| `failure` | "Intenté X y fallé" |

La lista completa está en `fipa00037.pdf` (FIPA ACL Message Structure). La cuestión no es memorizarla — la cuestión es que cada una de ellas corresponde a una primitiva que un protocolo de LLM terminará reintroduciendo.

### Mensaje canónico de FIPA-ACL

```
(inform
  :sender       agent1@platform
  :receiver     agent2@platform
  :content      "((price IBM 83))"
  :language     SL0
  :ontology     finance
  :protocol     fipa-request
  :conversation-id   conv-42
  :reply-with   msg-17
)
```

Siete campos llevan el sobre del protocolo; un campo (`content`) lleva la carga útil. El resto de los campos es exactamente lo que reinventas cada vez que acoplas reintentos, hilos y ontología a un protocolo JSON.

### Las dos plataformas heredadas

**JADE** (Java Agent DEvelopment framework, 1999–años 2020) fue el runtime compatible con FIPA más usado. Los agentes extendían una clase base, intercambiaban mensajes ACL, se ejecutaban dentro de contenedores y se coordinaban mediante "behaviors". La biblioteca de protocolos de interacción incluía contract-net, subscribe-notify, request-when y propose-accept.

**JACK** (Agent Oriented Software, comercial) enfatizaba el razonamiento BDI (Belief-Desire-Intention) sobre los mensajes de FIPA. Más formal, menos adoptado.

Ambas declinaron en cuanto la pila web devoró los casos de uso multiagente. MCP y A2A son los "contenedores" de runtime de 2026.

### Por qué se desvaneció FIPA

- **Sobrecarga de la ontología.** FIPA exigía una ontología compartida para interpretar `content`. Ponerse de acuerdo sobre ontologías es un proceso de estandarización que dura años. La web simplemente usó HTTP + JSON.
- **Semántica formal que nadie usaba.** SL (Semantic Language) daba condiciones de verdad rigurosas, pero la mayoría de los sistemas en producción usaban contenido de forma libre e ignoraban el formalismo.
- **Dependencia de las herramientas.** JADE era solo Java; JACK era comercial. Los equipos políglotas encontraron cómo rodear ambas.
- **Internet ganó la pila.** REST, luego JSON-RPC, luego gRPC reemplazaron el transporte de ACL.

### El resurgimiento de los LLM es FIPA-lite

Compara una `request` de FIPA con una `tools/call` de MCP:

```
(request                                {
  :sender  agent1                         "jsonrpc": "2.0",
  :receiver tool-server                   "method":  "tools/call",
  :content "(lookup stock IBM)"           "params":  {"name":"lookup_stock",
  :ontology finance                                   "arguments":{"symbol":"IBM"}},
  :conversation-id c42                    "id": 42
)                                        }
```

El mismo sobre, distinta sintaxis. Ambas llevan: quién, para quién, intención, carga útil, id de correlación. Ninguna es una revolución respecto a la otra — son compromisos distintos sobre el mismo diseño.

El estudio de 2025 de Liu et al. ("A Survey of Agent Interoperability Protocols: MCP, ACP, A2A, ANP", arXiv:2505.02279) hace explícita esta genealogía: MCP corresponde a los actos de habla de uso de herramientas, A2A a los actos de habla entre agentes pares, ACP a los actos de habla de rastro de auditoría y ANP a las extensiones de identidad descentralizada. Las nuevas especificaciones son descendientes de ACL con sintaxis JSON y semántica más laxa.

### El compromiso, dicho sin rodeos

**Lo que FIPA te daba y las especificaciones modernas abandonan:**

- Semántica formal — puedes probar que `inform` implica que el remitente cree el contenido.
- Un catálogo canónico de performativas — no hay que volver a discutir "¿deberíamos tener `cancel`?".
- Décadas de patrones de protocolos de interacción — contract-net, subscribe-notify, propose-accept — con propiedades de corrección conocidas.

**Lo que las especificaciones modernas te dan y FIPA no daba:**

- Cargas útiles nativas de JSON compatibles con todas las herramientas modernas.
- Contenido en lenguaje natural que los LLM pueden interpretar sin una ontología codificada a mano.
- Transporte sobre la pila web (HTTP, SSE, WebSocket).
- Descubrimiento de capacidades mediante el `server/discover` en vivo de MCP y las Agent Cards de A2A.

Semántica de intención más laxa para una implementación más sencilla. Ese es exactamente el compromiso.

### Protocolos de interacción que vale la pena portar

FIPA incluía ~15 protocolos de interacción. Tres de ellos merece la pena llevarlos a los sistemas multiagente de LLM:

1. **Contract Net Protocol (CNP).** El gestor emite `cfp` (llamada a propuestas); los postores responden con `propose`; el gestor acepta/rechaza. Este es el patrón canónico de mercado de tareas (Fase 16 · 16 Negociación).
2. **Subscribe/Notify.** El suscriptor envía `subscribe`; el publicador envía `inform` cada vez que el tema cambia. Esto es cada bus de eventos en 2026.
3. **Request-When.** "Haz X cuando se cumpla la condición Y." Acción diferida con precondiciones. El análogo en 2026 son las tareas diferidas en motores de flujo de trabajo durables (Fase 16 · 22 Escalado a producción).

Cada uno se mapea de forma limpia sobre colas de mensajes modernas, HTTP + polling o streaming con SSE.

### Qué se rompe cuando abandonas la ontología

Sin una ontología compartida, los agentes infieren el significado del contenido en lenguaje natural. El modo de fallo documentado de 2026 es la **deriva semántica**: dos agentes usan la misma palabra (`"customer"`) para conceptos sutilmente distintos, el agente receptor actúa según la interpretación equivocada y ningún validador de esquema lo detecta. El requisito de ontología de FIPA habría rechazado el mensaje en el momento del parseo.

Mitigaciones sin llegar a una ontología completa:

- JSON Schema en `content` — rechaza los errores estructurales en el cable.
- Artefactos tipados (A2A) — rechaza la modalidad equivocada.
- Performativa explícita en el sobre — hace que la intención sea inequívoca aunque el contenido sea lenguaje natural.

### Las especificaciones de 2026, mapeadas al legado de los actos de habla

| Especificación moderna | Análogo en FIPA | Qué conserva | Qué abandona |
|---|---|---|---|
| MCP `tools/call` | `request` | intención explícita, id de correlación | semántica formal, ontología |
| MCP `resources/read` | `query-ref` | intención explícita, id de correlación | semántica formal |
| Ciclo de vida de tareas de A2A | contract-net + request-when | ciclo de vida asíncrono, transiciones de estado | garantías formales de completitud |
| Eventos de streaming de A2A | subscribe/notify | push asíncrono | suscripción con predicado tipado |
| Contexto compartido de CA-MCP | blackboard (Hayes-Roth 1985) | memoria compartida con múltiples escritores | modelo de consistencia lógica |
| NLIP | contenido en lenguaje natural | nativo de LLM | esquema |

Leyendo la tabla de arriba abajo, el patrón es: conserva la primitiva estructural, abandona el formalismo y deja que los LLM tapen la ambigüedad.

```figure
sw-contract-net
```

## Constrúyelo

`code/main.py` implementa un traductor de FIPA-ACL con solo la biblioteca estándar. Codifica y decodifica el sobre canónico de ACL y muestra cómo toda forma de mensaje MCP / A2A se reduce a los mismos siete campos. La demo:

- Codifica cinco mensajes al estilo de MCP y al estilo de A2A como FIPA-ACL.
- Decodifica FIPA-ACL de vuelta a su equivalente moderno.
- Ejecuta una negociación de Contract Net de juguete entre un gestor y tres postores usando `cfp`, `propose`, `accept-proposal` y `reject-proposal`.

Ejecuta:

```
python3 code/main.py
npx tsx code/main.ts
```

La salida es una traza lado a lado que muestra cada mensaje moderno tanto en su forma JSON de 2026 como en su forma FIPA-ACL, y después una ida y vuelta de una puja de contract-net. Las mismas primitivas del protocolo sobreviven a la ida y vuelta; solo cambia la sintaxis.

## Úsalo

`outputs/skill-fipa-mapper.md` es una skill que lee cualquier especificación de protocolo de agentes y produce el mapeo a FIPA-ACL. Úsala antes de adoptar un protocolo nuevo para responder: "¿Es esto genuinamente nuevo, o es `inform` con sintaxis JSON?"

## Envíalo a producción

No traigas FIPA-ACL de vuelta. Trae de vuelta su lista de verificación:

- ¿Cuál es la primitiva de intención (performativa) de cada mensaje?
- ¿Hay un id de correlación para petición-respuesta y cancelación?
- ¿Hay un lenguaje de contenido explícito (JSON-RPC, texto plano, artefacto tipado estructurado)?
- ¿Los protocolos de interacción son de primera clase, o estás reimplementando contract-net desde cero?
- ¿Qué sucede cuando dos agentes discrepan sobre el significado del contenido (deriva semántica)?

Documenta estas cinco preguntas para cualquier protocolo nuevo antes de enviarlo a producción.

## Ejercicios

1. Ejecuta `code/main.py`. Observa la codificación de ida y vuelta. Identifica qué performativa de FIPA corresponde a `tools/call`, `resources/read` y a la creación de tareas de A2A.
2. Extiende la demo de contract-net con una performativa `cancel` que permita al gestor retirar la tarea a mitad de la puja. ¿Qué caso de fallo resuelve `cancel` que los reintentos por sí solos no resuelven?
3. Lee las secciones 4.1–4.3 de FIPA ACL Message Structure (http://www.fipa.org/specs/fipa00037/). Elige una performativa no cubierta en esta lección y describe su análogo moderno en JSON-RPC.
4. Lee Liu et al., arXiv:2505.02279. Para cada uno de MCP, A2A, ACP y ANP, enumera las familias de performativas de FIPA que conservan y las que abandonan.
5. Diseña un JSON-Schema mínimo para el campo `content` de una performativa `request` en tu propio sistema. ¿Qué te da ese esquema que el puro lenguaje natural no da, y qué te cuesta?

## Términos clave

| Término | Lo que dice la gente | Lo que en realidad significa |
|------|----------------|------------------------|
| Acto de habla | "Un enunciado que hace algo" | Austin/Searle: los enunciados como acciones. El padre teórico de ACL. |
| FIPA | "Esa cosa vieja de XML" | Foundation for Intelligent Physical Agents. Estandarizó ACL en 2000; en 2005 pasó a ser un comité de estándares de la IEEE Computer Society. |
| ACL | "Agent Communication Language" | El formato de sobre de FIPA: performativa + contenido + metadatos. |
| Performativa | "El verbo" | La clase de intención de un mensaje: `inform`, `request`, `propose`, `cfp`, etc. |
| KQML | "El predecesor de FIPA" | Knowledge Query and Manipulation Language (1993). Más simple, más estrecho. |
| Ontología | "Vocabulario compartido" | Una definición formal de los conceptos de los que habla el lenguaje de contenido. |
| SL0 / SL1 | "Los lenguajes de contenido de FIPA" | Semantic Language niveles 0 y 1 — la familia de lenguajes de contenido formales. |
| Contract Net | "Mercado de tareas" | El gestor emite cfp; los postores proponen; el gestor acepta. El protocolo de interacción canónico. |
| Protocolo de interacción | "Patrón de mensajes" | Una secuencia de performativas de corrección conocida: request-when, subscribe-notify, etc. |

## Lecturas adicionales

- [Liu et al. — A Survey of Agent Interoperability Protocols: MCP, ACP, A2A, ANP](https://arxiv.org/html/2505.02279v1) — el estudio canónico de 2025 que conecta las especificaciones modernas con el legado de FIPA
- [FIPA ACL Message Structure Specification (fipa00037)](http://www.fipa.org/specs/fipa00037/) — el formato de sobre ratificado en 2000
- [FIPA Communicate Act Library Specification (fipa00037)](http://www.fipa.org/specs/fipa00037/) — el catálogo completo de performativas
- [MCP specification 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28) — el equivalente actual, sin estado, de uso de herramientas de `request`/`query-ref`
- [A2A specification](https://a2a-protocol.org/latest/specification/) — el equivalente moderno entre agentes pares de contract-net y subscribe-notify