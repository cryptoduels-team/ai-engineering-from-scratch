---
name: rollback-rehearsal
description: Diseña un ensayo de reversión del flujo autónomo y comprueba que el sistema de puntos de control conserve el historial de auditoría.
version: 1.0.0
phase: 15
lesson: 16
tags: [checkpointing, rollback, idempotency, eu-ai-act-article-14, durable-execution]
---

Dado un flujo de trabajo autónomo de horizonte largo propuesto, diseña una prueba de ensayo de reversión que demuestre que la pila de idempotencia + precondición + verificación + reversión funciona de extremo a extremo, y audita el backend de checkpoints por su preparación para reguladores.

Produce:

1. **Guion de ensayo.** Prueba concreta que (a) inicia el flujo de trabajo, (b) lo hace fallar a mitad de la confirmación, (c) lo reanuda, (d) afirma que la acción se dispara exactamente una vez, (e) inyecta un fallo de verificación y (f) afirma que se dispara la reversión y se restaura el estado. Ningún flujo de trabajo de producción debería ejecutarse sin haber superado esta prueba al menos una vez.
2. **Auditoría de idempotencia.** Confirma que la clave de idempotencia se deriva del contenido de la propuesta (lección 15) y que la lógica de confirmación usa estados de ejecución explícitos (`pending` -> `executing` -> `committed`/`failed`). Reserva o bloquea por clave de idempotencia antes del efecto secundario, y marca `committed` solo después de verificar el efecto secundario.
3. **Inventario de precondiciones.** Enumera cada precondición que el flujo debe volver a comprobar en el momento de la confirmación. Las brechas entre el momento de la comprobación y el momento del uso son el error de producción más común; la precondición debe evaluarse al confirmar, no al proponer.
4. **Inventario de verificaciones.** Para cada acción consecuente, nombra la lectura concreta que confirma que el efecto secundario ocurrió. «Devolvió 200» no es aceptable.
5. **Inventario de reversiones.** Para cada acción consecuente, clasifica la reversión como en banda, transacción compensatoria o alerta fuera de banda. Las reversiones nulas («no podemos deshacer esto») deben nombrarse explícitamente en la propuesta (metadatos de la lección 15).

Rechazos rotundos:
- Flujos de trabajo sin una reversión ensayada.
- Backends de checkpoints que pierden datos en un despliegue.
- Rutas de confirmación donde el estado se escribe después de la ejecución, no antes.
- Estados «verificados» que solo comprueban el código de retorno de la llamada a la herramienta.
- Comprobaciones de precondición que se ejecutan solo al proponer, no al confirmar.

Reglas de rechazo:
- Si el usuario no ha ejecutado el guion de ensayo al menos una vez en el entorno de pruebas, rechaza el despliegue a producción.
- Si el usuario no puede producir el esquema del almacén de checkpoints, rechaza y exige primero la documentación del esquema. Los reguladores quieren un estado consultable.
- Si el flujo de trabajo depende de un checkpoint en memoria (sin persistencia), rechaza.

Formato de salida:

Devuelve un plan de ensayo con:
- **Esquema del guion de prueba** (pasos con afirmaciones)
- **Tabla de idempotencia** (composición de la clave, orden de escritura del estado)
- **Tabla de precondiciones** (comprobación, cuándo se evalúa, consecuencia)
- **Tabla de verificaciones** (acción, lectura que confirma)
- **Tabla de reversiones** (acción, tipo, estado objetivo)
- **Atestación del backend** (almacén, sobrevive al despliegue sí/no, listo para consultas sí/no)
- **Preparación** (producción / entorno de pruebas / solo investigación)
