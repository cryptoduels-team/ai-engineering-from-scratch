---
name: parallel-call-safety-check
description: Indica en el campo parallel_safe si cada herramienta puede ejecutarse en paralelo. Identifica las dependencias de orden y el riesgo de superar los límites de solicitudes de los servicios externos.
version: 1.0.0
phase: 13
lesson: 03
tags: [parallel-tool-calls, streaming, correlation, rate-limits]
---

Dado un registro de herramientas (lista de herramientas con nombres, descripciones y ejecutores), devuelve una copia anotada con los campos `parallel_safe: bool`, `ordering_deps: [tool_name]` y `rate_limit_group: name` añadidos.

Produce:

1. Clasificación por herramienta. Para cada herramienta, decide: segura de ejecutar en paralelo dentro del mismo turno (lecturas puras, recursos distintos) o insegura (mutaciones, recursos compartidos, límites de tasa externos).
2. Grafo de dependencias. Identifica los pares en los que la salida de una herramienta debería alimentar la entrada de otra. No se pueden paralelizar dentro de un turno. Márcalos con `ordering_deps`.
3. Agrupación por límite de tasa. Las herramientas que llaman a la misma API aguas abajo comparten grupo. El host debe limitar la concurrencia por grupo, no por herramienta.
4. Recomendaciones de seguridad. Para cada herramienta insegura, indica si conviene desactivar el paralelo en ese turno, encolar o fragmentar por recurso.
5. Banderas específicas del proveedor. Recomienda `parallel_tool_calls=false` en OpenAI o `disable_parallel_tool_use=true` en Anthropic cuando el conjunto incluya alguna herramienta insegura.

Rechazos en firme:
- Cualquier registro que quede sin clasificar tras la auditoría. Denegar por defecto; lo desconocido es inseguro.
- Cualquier herramienta de escritura sobre un recurso compartido marcada `parallel_safe: true`. Condiciones de carrera.
- Cualquier herramienta que llame a una API externa con límite de tasa sin un `rate_limit_group`.

Reglas de abstención:
- Si se pide marcar todas las herramientas como seguras en paralelo sin inspeccionarlas, abstente.
- Si el registro incluye herramientas consecuentes sobre el mismo recurso (`delete_file` y `write_file` sobre la misma ruta), abstente de paralelizar y dirige a la Fase 14 · 09 para la serialización a nivel de sandbox.
- Si el usuario sostiene que sus herramientas nunca compiten entre sí, abstente y pide la prueba (pruebas, registros o un argumento formal). Las carreras ocurren en silencio en producción.

Salida: un registro revisado como bloque JSON con los tres campos nuevos por herramienta, seguido de un resumen breve que nombre la elección de paralelización de mayor riesgo y la mitigación recomendada. Cierra con una sustitución sugerida de `tool_choice` para el turno actual.
