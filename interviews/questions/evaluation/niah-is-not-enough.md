---
id: niah-is-not-enough
title: A perfect needle test and a long contract
card: evaluation
kind: concept
level: 2
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer, forward-deployed-ai-engineer]
rounds: [ml-breadth, system-design]
tags: [long-context, niah, ruler, effective-context]
minutes: 8
lessons: [phases/05-nlp-foundations-to-advanced/28-long-context-evaluation]
manuals: []
practice: []
cheatsheet: [llm-evaluation]
related: [evaluation/effective-context-spec-sheet]
updated: 2026-11-03
---

Una model card anuncia una ventana de contexto de un millón de tokens y un score perfecto en un test de aguja en un pajar a esa longitud. Tu producto le pide al modelo reconciliar cifras que aparecen en varios lugares a lo largo de un contrato largo. ¿La card responde tu pregunta, y qué mides en vez de eso?

## Respuesta corta

No. Un test de aguja sola mide la recuperación de un hecho plantado, y los modelos frontier lo saturan. Tu tarea es agregación multi hop, que se degrada bruscamente más allá de ~128k tokens en la mayoría de los modelos. Corre un test multi hop en tu longitud objetivo y reporta dos números: la longitud efectiva de recuperación y la longitud efectiva de razonamiento.

## Respuesta completa

### Qué mide la prueba de la aguja en el pajar

Coloca un hecho a una profundidad controlada en texto de relleno y pídelo. Barré profundidad y longitud. Es la línea base, y es necesaria pero no suficiente. El éxito con una aguja sola no predice el éxito con varias agujas, y ninguno predice el razonamiento sobre hechos dispersos, que es la primera tarea en fallar.

### Qué agregan los benchmarks más duros

- Una suite multi-tarea con 13 tipos de tarea a través de recuperación, trazado multi hop, agregación y question answering. En su primer lanzamiento solo la mitad de los 17 modelos que reclamaban contexto 32k mantuvo su calidad a 32k.
- Un test de coreferencia multi-ronda con 8, 24 o 100 agujas, que muestra cuántos hechos puede sostener un modelo a la vez. En un modelo anunciado de 10M tokens, la variante de 8 agujas cayó a 26.3 por ciento a 1M tokens.
- Agujas no léxicas que no comparten palabras con la consulta, para que la recuperación necesite un paso de razonamiento.

### Los dos números para tu spec sheet

1. **Longitud efectiva de recuperación**: el contexto más largo donde el test de aguja aún pasa con un umbral como 90 por ciento.
2. **Longitud efectiva de razonamiento**: el contexto más largo donde una tarea multi hop o de agregación pasa con un umbral como 70 por ciento. Usualmente es el 25 a 50 por ciento de la ventana anunciada.

### Diseña una prueba para tu contrato

Planta tres asignaciones encadenadas en el relleno, como un valor, un segundo valor definido desde el primero y un tercero definido desde el segundo, y pide el último. Prueba profundidades 0, 0.25, 0.5, 0.75 y 1.0 en cada longitud. Usa agujas que no compartan palabras clave con el relleno. Registra el tiempo de primer token con cada ejecución; un prompt de un millón de tokens puede tardar 30 a 120 segundos en prefildearse.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué un pase de aguja sola no predice un pase de tres agujas? Esperado: varios hechos necesitan atención en varias posiciones a la vez; el test multi-aguja mide malabares, no recuperación.
- **Nivel 2:** ¿Qué profundidades testeas? Esperado: 0, 0.25, 0.5, 0.75 y 1.0, porque los modelos atienden menos el medio de la entrada.
- **Nivel 3:** El hecho plantado usa las mismas palabras que el texto circundante. ¿Qué sale mal? Esperado: la recuperación se vuelve match léxico trivial; usa una aguja sin solapamiento literal.
- **Nivel 3:** ¿Qué mides junto a la precisión en la longitud objetivo? Esperado: tiempo de primer token y costo por consulta; un prompt de un millón de tokens puede tardar 30 a 120 segundos en prefildearse.

## Respuestas equivocadas

- "El score del proveedor es evidencia independiente." Los proveedores publican sus propios scores; re-córrelo sobre tu tarea a tu longitud.
- "Pasar a un millón significa pasar a toda longitud más corta y toda tarea." Reporta la curva por tipo de tarea; un agregado esconde grandes diferencias a nivel de tarea.
- "Testea solo la profundidad media." Muchas implementaciones lo hacen; el medio es donde los modelos atienden menos, así que prueba cinco profundidades.

## Enseñado en

La [lección de evaluación de contexto largo](../../../phases/05-nlp-foundations-to-advanced/28-long-context-evaluation/) nombra los benchmarks y los dos números para una spec sheet.