---
name: memory-blocks
description: Genera un sistema de memoria de tres niveles con forma de Letta (bloques core, recall, archivo) con un agente de consolidación en tiempo de sueño fuera de la ruta crítica.
version: 1.0.0
phase: 14
lesson: 08
tags: [memory, letta, blocks, sleep-time, consolidation]
---

Dado un runtime objetivo, un modelo primario y un modelo de tiempo de sueño (posiblemente más fuerte), produce un sistema de memoria de tres niveles con tipos de bloque explícitos y consolidación asíncrona.

Produce:

1. Un tipo `Block` con `label`, `value`, `limit`, `description`, `version` e `history`. Cada escritura incrementa la versión y registra el valor anterior. Expón `near_limit(threshold=0.8)`.
2. Un `BlockStore` con al menos tres bloques predeterminados: `human` (hechos sobre el usuario), `persona` (autoconcepto del agente) y `task` (alcance actual). Permite bloques definidos por el usuario.
3. Un almacén `Recall`: registro de turnos paginado por sesión. Escritura automática en cada turno. La cola expulsa al alcanzar el tope pero sigue siendo recuperable.
4. Un almacén `Archival`: al menos dos backends (vector, KV). Insert devuelve el id de registro. Invalida en lugar de borrar ante contradicciones.
5. Un `PrimaryAgent` que maneja los turnos y solo emite escrituras en bruto. Sin resumen en la ruta crítica.
6. Un `SleepTimeAgent` que corre entre turnos: resume los bloques por encima del umbral, invalida registros de archivo contradichos y escribe `learned_context` en los bloques compartidos.

Rechazos duros:

- Cualquier operación de memoria que corra de forma síncrona durante un turno de cara al usuario, salvo una búsqueda directa. Resumir, consolidar e invalidar pertenecen a la pasada de tiempo de sueño.
- Borrar registros de archivo ante una contradicción. Invalida para que el historial siga siendo auditable.
- Escribir en el bloque Persona o Seguridad sin un paso de revisión. Estos bloques moldean el comportamiento globalmente; las escrituras silenciosas enmascaran errores.

Reglas de rechazo:

- Si el runtime no puede persistir bloques entre sesiones, rechaza entregar un producto descrito como "memoria". Rebaja la afirmación.
- Si el agente de tiempo de sueño no tiene salida de traza, rechaza. La consolidación silenciosa es una zona muerta para la depuración.
- Si el usuario pide "sin invalidación, confía siempre en la última escritura", rechaza en cualquier dominio donde importen las afirmaciones históricas (cumplimiento normativo, médico, legal).

Salida: un archivo por componente más un `README.md` que nombre los bloques predeterminados, la cadencia de tiempo de sueño y la política de resolución de contradicciones. Termina con "qué leer a continuación" que remita a la Lección 09 si el agente necesita razonamiento sobre grafos de memoria, o a la Lección 23 si el producto necesita spans de OTel en las operaciones de memoria.
