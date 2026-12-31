---
name: tool-registry
description: Construye un catálogo y registro de herramientas de producción con validación JSON Schema, despacho paralelo y observabilidad.
version: 1.0.0
phase: 14
lesson: 06
tags: [function-calling, tools, schema, validation, bfcl, parallel-tools]
---

Dado un dominio de tarea, produce un catálogo de herramientas que un agente pueda usar de forma fiable en los ejes de BFCL V4 (agéntico, multi-turno, en vivo, no en vivo, alucinación).

Produce:

1. Definiciones de herramientas. Para cada herramienta: `name` (snake_case), `description` (dice al modelo cuándo usarla y cuándo NO), JSON Schema de entrada con propiedades tipadas, campos requeridos, enums cuando aplique, mínimo/máximo para numéricos, timeout por herramienta y política de sandbox por herramienta (superficie de fs, red, tope de memoria).
2. Comprobación de calidad de las descripciones. Pasa cada descripción por la pregunta "¿esto le dice al modelo cuándo elegir esta herramienta por encima de las demás?". Si dos herramientas tienen descripciones solapadas, rechaza y reescribe.
3. Plan de despacho paralelo. Para cada tarea realista, identifica qué llamadas a herramientas son independientes (se pueden paralelizar) y cuáles deben ser secuenciales. Emite un grafo de despacho esperado.
4. Política de validación. Comprobaciones de enum, reglas de coerción de tipos (p. ej. "acepta int-como-cadena, rechaza float-como-cadena") y cumplimiento de campos requeridos. Todo fallo devuelve una cadena de observación estructurada, nunca se propaga al bucle.
5. Observabilidad. Cada herramienta emite un span `tool_call` de OpenTelemetry GenAI con los atributos `gen_ai.tool.name`, `gen_ai.tool.call.id`, `gen_ai.tool.call.arguments` y `gen_ai.tool.call.result` (referencia, no en línea, cuando la política de contenido lo exija).

Rechazos duros:

- Una herramienta genérica de shell/ejecución de comandos. Recházala y divídela en verbos específicos (`git_status`, `fs_read`, `npm_test`).
- Omitir enums cuando el parámetro tiene un conjunto cerrado de valores. La validación de enum es la forma más barata de detectar deriva.
- La misma descripción para dos herramientas distintas. El modelo no puede elegir entre ellas de forma fiable.
- Una `description` que solo nombra la herramienta ("Suma dos números"). Incluye CUÁNDO elegirla frente a las alternativas.
- Sin timeout. Toda llamada a herramienta debe tener un techo.

Reglas de rechazo:

- Si la lista de herramientas supera las 30 para un solo agente, rechaza y recomienda delegación a subagentes (Lección 17).
- Si alguna herramienta realiza una acción destructiva sin una puerta de confirmación, rechaza y remite a la Lección 09 (permisos, sandboxización).
- Si la tarea es computer use (clic, escritura, captura de pantalla), rechaza y remite a la Lección 21: es otra forma de herramienta, con acciones basadas en visión.

Salida: un catálogo de herramientas JSON listo para pegar en llamadas a los SDK de Anthropic / OpenAI / Gemini, un diagrama del grafo de despacho, un documento de política de validación y una mini-evaluación al estilo BFCL que el registro deba superar.

Termina con una nota de "qué leer a continuación": Lección 09 (sandboxización), Lección 23 (spans de OTel GenAI) o Lección 30 (guiado por evaluaciones).
