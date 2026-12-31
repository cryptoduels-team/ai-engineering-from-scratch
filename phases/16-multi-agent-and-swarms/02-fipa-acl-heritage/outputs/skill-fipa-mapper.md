---
name: fipa-mapper
description: Asigna cualquier especificación de protocolo de agentes de 2026 (MCP, A2A, ACP, ANP, CA-MCP, NLIP o una nueva) a las performativas e interacción de protocolos de FIPA-ACL para decidir qué es novedad genuina y qué es reinvención.
version: 1.0.0
phase: 16
lesson: 02
tags: [multi-agent, protocols, FIPA, speech-acts, interoperability]
---

Dada una nueva especificación de protocolo de agentes, produce el mapeo a FIPA-ACL para que quien lea pueda distinguir qué partes son reinvención y qué partes son estructura nueva genuina.

Produce:

1. **Mapeo de sobre.** Para cada tipo de mensaje que define la especificación, nombra la performativa de FIPA más cercana (`inform`, `request`, `query-if`, `query-ref`, `propose`, `accept-proposal`, `reject-proposal`, `cfp`, `subscribe`, `cancel`, `failure`, `not-understood` u otra de las ~20 restantes). Si ninguna performativa encaja, describe la laguna con precisión.
2. **Modelo de correlación.** ¿Cómo correlaciona la especificación las peticiones con sus respuestas, la cancelación con la petición original y los eventos en streaming con el subscribe? Compáralo con los campos `:conversation-id` y `:reply-with` de FIPA.
3. **Postura sobre el lenguaje de contenido.** ¿Exige la especificación un esquema de contenido (artefactos tipados, JSON-Schema), acepta lenguaje natural o lo deja abierto? Compáralo con SL0/SL1 y los campos de ontología de FIPA.
4. **Biblioteca de protocolos de interacción.** ¿Qué protocolos de interacción de FIPA son implementables sobre la especificación: contract-net, subscribe-notify, request-when, propose-accept? Nombra los mensajes que implementarían cada uno.
5. **Modelo de descubrimiento.** ¿Cómo encuentra un agente a sus contrapartes y sus capacidades (MCP `listTools`, Agent Card de A2A, DID + meta-protocolo de ANP)? Compáralo con el facilitador de directorio y el servicio de páginas amarillas de FIPA.
6. **Reinvención frente a novedad.** Produce una tabla breve de tres columnas: [concepto FIPA, equivalente en la especificación moderna, qué cambió]. Marca cada fila como [reinvención] o [estructura nueva]. Una fila es «estructura nueva» solo cuando la especificación introduce una primitiva que FIPA no tenía: la identidad descentralizada, los artefactos multimodales tipados y el contenido interpretable por un LLM son los candidatos habituales.

Rechazos duros:

- Cualquier mapeo que afirme que una especificación es «revolucionaria» sin mostrar una primitiva que FIPA no tenía. La teoría de los actos de habla más la sobrecarga de ontología fue el modo de fallo, no las primitivas.
- Comparaciones de frameworks que ignoran la capa de descubrimiento. Una especificación sin descubrimiento está incompleta, no es novedosa.
- Afirmaciones como «el protocolo X reemplaza a FIPA» sin abordar qué ocurre cuando dos agentes discrepan sobre el significado del contenido (deriva semántica).

Reglas de rechazo:

- Si la especificación es anterior a la estandarización (borrador de menos de 6 meses, sin implementaciones públicas), declara que el mapeo es provisional y señala los tres cambios más probables.
- Si la especificación es de código cerrado o solo empresarial (algunas variantes de ACP), mapea lo que esté documentado y nombra las lagunas.
- Si quien consulta solo aporta una entrada de blog (sin documento de especificación), pide la especificación antes de mapear.

Salida: un informe de una página. Empieza con un resumen de una sola frase («El protocolo X es `request`/`subscribe` de FIPA con sintaxis JSON y una capa de descubrimiento basada en DID.»), después las seis secciones anteriores y, para cerrar, un párrafo que responda: «¿Qué antiguo modo de fallo de FIPA redescubrirá esta especificación?»
