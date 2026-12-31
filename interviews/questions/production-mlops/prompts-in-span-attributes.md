---
id: prompts-in-span-attributes
title: Should the full prompt live on the span
card: production-mlops
kind: tradeoff
level: 2
roles: [ai-evaluation-reliability-engineer, inference-engineer, ai-data-engineer]
rounds: [system-design, design-review]
tags: [tracing, pii, content-capture, genai-conventions]
minutes: 8
lessons: [phases/14-agent-engineering/23-otel-genai-conventions, phases/13-tools-and-protocols/20-opentelemetry-genai]
manuals: []
practice: []
cheatsheet: [genai-observability]
related: [production-mlops/read-this-span, production-mlops/renamed-token-attribute]
updated: 2026-11-03
---

Tu backend de traces puede almacenar el prompt completo y la completión en cada span de modelo. El equipo de soporte lo quiere activado, porque debuguean tickets desde los traces. El equipo de seguridad lo quiere desactivado. ¿Qué decides, y cómo le das aun así a soporte lo que necesita?

## Respuesta corta

Mantén el content capture apagado, que es el valor predeterminado que recomiendan las convenciones. Almacena prompts y completiones en tu propio store, con control de acceso y un período de retención, y registra un reference id en el span. Soporte sigue el id desde el trace hasta el contenido, y el backend de traces nunca sostiene datos del cliente.

## Respuesta completa

### Cuál es el valor predeterminado

Por defecto un span lleva timing y métricas, no prompts ni completiones. El content capture es opt-in a través de la variable de stability opt-in y variables de contenido separadas. Cuando está activado, el contenido aterriza en `gen_ai.input.messages`, `gen_ai.output.messages` y `gen_ai.system_instructions`, o en los content events del span.

### Qué sale mal cuando está activado

Los prompts llevan datos personales, secretos y documentos de clientes. Los operadores leen traces, y el backend de traces fija su propia retención. La lección de convenciones lista "capturar prompts completos en spans" como la primera manera en que el patrón falla. Un backend de traces también es un objetivo atractivo, porque sostiene todo en un solo lugar.

### El patrón que funciona

Almacena el contenido fuera del trace: en tu log store u object store, bajo tu propio control de acceso, audit log y retención. Pon un reference id en el span. La lección llama a esto el patrón de referencia externa, y también es la defensa contra el content poisoning, porque el texto envenenado nunca entra al store de telemetría.

### Qué recibe soporte

El mismo path de debugging con un paso extra: trace, span, reference id, content store. El store puede redactar patrones conocidos al escribir y registrar cada lectura. La mayoría de los tickets no necesita el contenido en absoluto, porque el span ya muestra el modelo, los tokens, la latencia, las llamadas a herramientas y el status.

### Qué sacrificas

Una vista de un clic del prompt dentro de la UI de traces. Ese es el precio, y es pequeño comparado con un backend de traces lleno de datos de clientes.

## Preguntas de seguimiento

- **Nivel 2:** ¿Qué spans pueden llevar contenido crudo cuando el capture está activado? Esperado: ninguno en producción. Mantén una regla, solo referencias, para que nadie tenga que decidir por span.
- **Nivel 3:** Un desarrollador activa el capture en staging por un día. ¿Cuál es el riesgo? Esperado: staging a menudo replaya prompts de producción, y el backend los conserva por su período de retención. Usa prompts sintéticos o limpia antes del export.
- **Nivel 3:** ¿Cómo evitas que el content store se vuelva la misma fuga? Esperado: acceso por rol, un audit log de lecturas, un período de retención, y redacción de patrones conocidos antes de la escritura.

## Respuestas incorrectas

- "Activarlo, el backend de traces es interno." Los operadores internos leen traces, y la retención del backend no es tu política.
- "Guarda un hash del prompt en el span." Un hash muestra repetición pero no le da nada que leer a soporte. Un reference id hacia un store controlado hace ambas.
- "Mantén el contenido en el span y quita los datos personales con una regex." Los patrones fallan, y el span sigue siendo el store equivocado con la retención equivocada.

## Enseñado en

La [lección de convenciones](../../../phases/14-agent-engineering/23-otel-genai-conventions/) fija la regla de opt-in y el patrón de almacenar contenido fuera del span, y la [lección de OpenTelemetry GenAI](../../../phases/13-tools-and-protocols/20-opentelemetry-genai/) nombra los content events.