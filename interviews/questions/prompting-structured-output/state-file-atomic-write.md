---
id: state-file-atomic-write
title: Review a state write that can corrupt the next session
card: prompting-structured-output
kind: code-reading
level: 4
roles: [agentic-ai-engineer, applied-ai-engineer]
rounds: [coding, design-review]
tags: [repo-memory, atomic-write, schema, idempotency, code-reading]
minutes: 12
lessons: [phases/14-agent-engineering/34-repo-memory-and-state]
manuals: []
practice: []
cheatsheet: [context-engineering]
related: [prompting-structured-output/take-home-two-tier-memory]
updated: 2026-11-03
---

Un workbench de agente persiste su estado entre sesiones con este código. Revísalo. ¿Qué puede salir mal, qué hace el writer de la lección en su lugar, y qué más pertenece alrededor de la escritura?

```python
def save_state(path, state):
    try:
        path.write_text(json.dumps(state))
    except Exception:
        return
```

## Respuesta corta

Dos fallas. Un crash en medio de la escritura deja un archivo truncado que la siguiente sesión carga como estado corrupto, y el except silencioso lo esconde, así que el agente reanuda contra basura sin señal. El writer de la lección crea un archivo temp en el mismo directorio, escribe, sincroniza al disco y renombra sobre el target, para que el archivo en disco sea o la versión vieja o la nueva. Alrededor suyo pertenecen una verificación de esquema que rechaza un estado malo antes de que se escriba, un campo de versión con un path de migración, e idempotency keys para llamadas a tools que no son seguras de repetir.

## Respuesta completa

### Los dos bugs

La lección señala un bug report de un proyecto open-source de marzo de 2026 con esta shape exacta: el archivo de estado se escribía con una escritura de texto simple y las excepciones se capturaban y silenciaban. Las escrituras parciales dejaban sesiones reanudando contra estado corrupto sin señal. El primer bug es la escritura no atómica. El segundo es la cláusula except que convierte una falla ruidosa en una callada.

### El writer atómico

1. Crea un archivo temp con `tempfile.mkstemp` junto al target, dentro de su directorio.
2. Escribe el contenido.
3. `fsync` para que los bytes lleguen al disco.
4. `os.replace` el archivo temp sobre el target, que es un rename atómico en POSIX y en Windows.

Un lector ve el archivo viejo o el nuevo, nunca una mezcla.

### Schema primero

El archivo de estado lleva un contrato: keys requeridas, un enum de valores de status permitidos, valores prohibidos como null para un array, un patrón para task ids, y un entero `schema_version`. El manager valida antes de escribir, así que una escritura mala es una escritura rechazada, y se niega a cargar un archivo en una versión que no puede migrar. Un script de migración se envía con cada bump de esquema y corre idempotently al arranque.

### Alrededor de la escritura

- **Idempotency keys.** Si un crash aterriza entre una llamada a tool y su checkpoint, la recuperación reintenta la llamada. Bien para un read; peligroso para un email o un insert de database. Registra un registro de started con el call id antes de la ejecución y un registro de completed con el resultado después de ella. En un reintento, una llamada con un registro completed se salta y se usa su resultado almacenado. Una llamada con solo un registro started puede o no haber corrido, así que reconcíliala primero, por ejemplo preguntando al sistema target si esa idempotency key fue aplicada, antes de repetirla o saltarla.
- **Estado pequeño, artifacts separados.** Transcripts, archivos generados y datasets viven en sus propios archivos o en object storage; el estado sostiene solo los paths.
- **Event log más snapshot.** Añade cada mutación a un event log y toma un snapshot del estado en un schedule; la reanudación lee el snapshot y replayea los eventos posteriores, lo que también te deja replayar decisiones del agente al debuguear.

### Qué pertenece al archivo

El task id activo, los archivos tocados esta sesión, las suposiciones hechas, los blockers abiertos y la próxima acción. No transcripts crudos, traces de razonamiento, completions sampleadas ni model ids de proveedor. El test es si la entrada sería útil dentro de tres meses en un rerun de CI.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué el archivo temp vive en el mismo directorio que el target? Esperado: para que el paso final sea un rename en el mismo filesystem y se mantenga atómico; la receta de la lección es un archivo temp junto al target, escribir, sincronizar, reemplazar.
- **Nivel 4:** Un agente falla después de invocar una herramienta, pero antes de guardar el punto de control. ¿Qué riesgo hay al reanudar la tarea y cómo lo evitas? Esperado: repetir la llamada puede duplicar un correo o una inserción. Antes de ejecutarla, registra el identificador de la llamada y el estado started. Al terminar, guarda el estado completed y el resultado. Si ya terminó, reutiliza el resultado. Si solo consta started, averigua qué ocurrió antes de repetirla.
- **Nivel 4:** Dos agentes escriben el mismo archivo de estado dentro de 50 ms. ¿Qué salva el rename atómico, y qué no? Esperado: previene un archivo roto, así que cada lector ve una versión completa; no evita que la segunda escritura reemplace a la primera, lo que necesita coordinación entre los writers.
- **Nivel 4:** ¿Qué pertenece al archivo de estado y qué no? Esperado: la tarea activa, los archivos tocados, las suposiciones, los blockers y la próxima acción; no transcripts, traces de razonamiento, completions ni model ids de proveedor, y los artifacts grandes solo por path.

## Respuestas incorrectas

- "Atrapa la excepción y sigue, la próxima escritura lo arreglará." El except silencioso es el segundo bug; esconde un archivo truncado que la siguiente sesión carga.
- "Escribe a un archivo temp, luego cópialo sobre el target." Una copia también puede ser interrumpida; el paso atómico es el rename.
- "Guarda el transcript completo en el estado para que no se pierda nada." Los transcripts son telemetría, no estado durable; mantén el archivo pequeño y mantén los artifacts en archivos separados con solo sus paths en el estado.

## Enseñado en

La lección de [repo memory](../../../phases/14-agent-engineering/34-repo-memory-and-state/) da la receta de la escritura atómica, el contrato de schema primero, las idempotency keys y el patrón de event log.