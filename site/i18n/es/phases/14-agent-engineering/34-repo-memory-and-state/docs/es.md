# Memoria de repositorio y estado duradero

> El historial de chat es volátil. El repositorio es duradero. El workbench guarda el estado del agente en archivos versionados, de modo que la siguiente sesión, el siguiente agente y el siguiente revisor lean todos de la misma fuente de verdad.

**Tipo:** Construir
**Lenguajes:** Python (stdlib + `jsonschema` opcional), TypeScript
**Prerrequisitos:** Fase 14 · 32 (Minimal Workbench)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Definir qué pertenece a la memoria de repositorio y qué pertenece al historial de chat.
- Redactar JSON Schemas para `agent_state.json` y `task_board.json`.
- Construir un gestor de estado que cargue, valide, modifique y persista el estado de forma atómica.
- Usar el esquema para rechazar las escrituras incorrectas antes de que corrompan el workbench.

## El problema

El agente termina una sesión. El chat se cierra. La siguiente sesión se abre y pregunta por dónde empezar. El modelo dice "déjame revisar los archivos", lee notas obsoletas y rehace trabajo que ya estaba completo. O peor aún: reescribe un archivo terminado porque nadie le dijo que el archivo estaba terminado.

La solución del workbench es la memoria de repositorio: el estado vive en archivos JSON en el repositorio, escritos conforme a un esquema, persistidos de forma atómica y amigables con el diff en la revisión de código. El chat es un flujo transitorio; el repositorio es el sistema de registro.

## El concepto

```mermaid
flowchart LR
  Agent[Bucle del agente] --> Manager[StateManager]
  Manager --> Schema[agent_state.schema.json]
  Schema --> Validate{¿Es válido?}
  Validate -- Sí --> Write[agent_state.json]
  Validate -- No --> Reject[Rechazar y lanzar una excepción]
  Write --> Manager
```

### Qué pertenece a la memoria de repositorio

| Pertenece | No pertenece |
|---------|-----------------|
| Id de tarea activa | Transcripciones de chat en bruto |
| Archivos tocados en esta sesión | Trazas de razonamiento a nivel de token |
| Supuestos que hizo el agente | "El usuario parecía frustrado" |
| Bloqueos abiertos | Completaciones muestreadas |
| Siguiente acción | Ids de modelo específicos del proveedor |

La prueba es la durabilidad: ¿esto seguiría siendo útil dentro de tres meses en una reejecución de CI? Si sí, repositorio. Si no, telemetría.

### Estado schema-first

JSON Schema es el contrato. Sin él, cada agente inventa campos nuevos, cada revisor aprende una estructura nueva y cada script de CI tiene que tratar las versiones anteriores como casos especiales. Con él, una escritura incorrecta es una escritura rechazada.

El esquema cubre:

- Claves obligatorias.
- Valores de `status` permitidos.
- Valores prohibidos (p. ej. `null` para arrays).
- Restricciones de patrón (los ids de tarea coinciden con `T-\d{3,}`).
- Campo de versión para las migraciones.

### Escrituras atómicas

Las escrituras de estado deben sobrevivir a fallos parciales: escribir a un tempfile, hacer fsync, renombrar sobre el destino. El archivo de estado es la fuente de verdad; un archivo escrito a medias es peor que no tener archivo alguno.

### Migraciones

Cuando el esquema cambia, incluye un script de migración junto al bump del esquema. El archivo de estado lleva un campo `schema_version`; el gestor se niega a cargar un archivo de una versión que no puede migrar.

```figure
wb-state-persist
```

## Constrúyelo

`code/main.py` implementa:

- `agent_state.schema.json` y `task_board.schema.json`.
- Un validador basado solo en la stdlib (subconjunto de JSON Schema: required, type, enum, pattern, items).
- `StateManager.load`, `StateManager.update`, `StateManager.commit` con escrituras atómicas temp-and-rename.
- Una demo que modifica el estado, lo persiste, lo recarga y demuestra el round-trip.

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

El script escribe `workdir/agent_state.json` y `workdir/task_board.json`, los modifica a lo largo de dos turnos y muestra por pantalla el estado validado en cada paso.

## Patrones de producción en el mundo real

Cuatro patrones convierten el mínimo de esta lección en algo que un monorepo multiagente puede resistir.

**La escritura atómica temp-and-rename no es opcional.** Un reporte de bugs del proyecto Hive de marzo de 2026 documenta el modo de fallo con claridad: `state.json` se escribía vía `write_text()` y las excepciones se capturaban y silenciaban. Las escrituras parciales dejaban sesiones reanudándose contra un estado corrupto sin señal alguna. La solución es siempre la misma: `tempfile.mkstemp` en el mismo directorio que el destino, escribir, `fsync`, `os.replace` (renombrado atómico en POSIX y Windows). El `atomic_write` de esta lección hace exactamente eso.

**Claves de idempotencia en cada llamada a herramienta no idempotente.** Si un agente se cae después de llamar a una herramienta pero antes de hacer checkpoint del resultado, la recuperación reintenta la llamada a la herramienta. Es seguro para lecturas; peligroso para correos, inserciones en base de datos y subidas de archivos. El patrón: registrar en un `pending_calls.jsonl` el ID de cada llamada a herramienta antes de ejecutarla. En el reintento, busca el ID; si está presente, sáltate la llamada y usa el resultado en caché. Anthropic y LangChain lo señalan ambos en sus guías de 2026; el checkpointer de LangGraph persiste las escrituras pendientes por la misma razón.

**Separa los artefactos grandes del estado.** No guardes CSVs, transcripciones largas ni archivos generados dentro de `agent_state.json`. Guarda el artefacto como un archivo aparte (o súbelo a un almacenamiento de objetos) y conserva solo la ruta en el estado. Los checkpoints se mantienen pequeños y rápidos; los artefactos crecen de forma independiente.

**Event sourcing para auditoría, snapshots para reanudar.** Agrega al event log (`state.events.jsonl`) en cada modificación; periódicamente, escribe un snapshot en `state.json`. La reanudación lee el snapshot y luego reproduce los eventos posteriores al timestamp del snapshot. Esto cuesta más disco pero te permite reproducir las decisiones del agente textualmente — esencial al depurar ejecuciones de horizonte largo. Postgres usa la misma idea de log más checkpoint en la capa de almacenamiento con su WAL, aunque a un nivel mucho más bajo que los eventos de la aplicación.

**Migraciones de esquema o negarse a cargar.** El entero `schema_version` es el contrato. Cuando el gestor carga un archivo en una versión desconocida, se niega a leerlo. Incluye un script de migración junto al bump del esquema; `tools/migrate_state.py` se ejecuta de forma idempotente en cada arranque.

## Úsalo

En producción:

- **Checkpointers de LangGraph.** La misma idea, distinto almacenamiento. El checkpointer persiste el estado del grafo en SQLite, Postgres o un backend propio. El esquema que enseña esta lección es al que acudes cuando el checkpointer muere y necesitas leer el estado a mano.
- **Letta memory blocks.** Bloques persistentes con esquemas estructurados (Phase 14 · 08). La misma disciplina, acotada a personas de larga ejecución.
- **Session store del OpenAI Agents SDK.** Backends conectables y conscientes del esquema. El archivo de estado de esta lección es el backend de archivo local.

## Llévalo a producción

`outputs/skill-state-schema.md` genera un par de JSON Schemas específicos del proyecto (state + board), un `StateManager` en Python cableado a escrituras atómicas y un esqueleto de migración para que el próximo bump del esquema no rompa el workbench.

## Ejercicios

1. Añade un timestamp `last_human_touch`. Rechaza cualquier escritura del agente dentro de los cinco segundos posteriores a una edición humana.
2. Extiende el validador para soportar `oneOf`, de modo que una tarea pueda ser una tarea de build o una tarea de revisión con campos obligatorios distintos.
3. Añade un campo `schema_version` y escribe la migración de v1 a v2 (renombrar `blockers` a `risks`).
4. Mueve el backend de almacenamiento de un archivo local a SQLite. Mantén idéntica la API de `StateManager`.
5. Ejecuta dos agentes contra el mismo archivo de estado con una carrera de escritura de 50 ms. ¿Qué sale mal y cómo te salva el renombrado atómico?

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|------------------------|
| Memoria de repositorio | "Archivo de notas" | Estado guardado en archivos rastreados del repositorio, bajo un esquema |
| Schema-first | "Validar las entradas" | Definir el contrato antes del escritor, rechazar el drift |
| Escritura atómica | "Solo renombra" | Escribir a temp, fsync, renombrar, para que los fallos parciales no puedan corromper |
| Migración | "Bump de esquema" | Un script que convierte el estado vN en el estado v(N+1) |
| Sistema de registro | "Fuente de verdad" | El artefacto que el workbench trata como autoritativo |

## Lecturas adicionales

- [Especificación de JSON Schema](https://json-schema.org/specification.html)
- [Checkpointers de LangGraph](https://langchain-ai.github.io/langgraph/concepts/persistence/)
- [Letta memory blocks](https://docs.letta.com/v1-sdk/memory/memory-blocks)
- [Fast.io, AI Agent State Checkpointing: A Practical Guide](https://fast.io/resources/ai-agent-state-checkpointing/) — checkpointing schema-first con idempotencia
- [Fast.io, AI Agent Workflow State Persistence: Best Practices 2026](https://fast.io/resources/ai-agent-workflow-state-persistence/) — control de concurrencia, TTL, event sourcing
- [Hive Issue #6263 — non-atomic state.json writes silently ignored](https://github.com/aden-hive/hive/issues/6263) — el modo de fallo en un proyecto real
- [eunomia, Checkpoint/Restore Systems: Evolution, Techniques, Applications](https://eunomia.dev/blog/2025/05/11/checkpointrestore-systems-evolution-techniques-and-applications-in-ai-agents/) — primitivas CR de la historia de los sistemas operativos aplicadas a agentes
- [Indium, 7 State Persistence Strategies for Long-Running AI Agents in 2026](https://www.indium.tech/blog/7-state-persistence-strategies-ai-agents-2026/)
- [Microsoft Agent Framework, Compaction](https://learn.microsoft.com/en-us/agent-framework/agents/conversations/compaction) — gestor de checkpoints del proveedor
- Phase 14 · 08 — memory blocks y sleep-time compute
- Phase 14 · 32 — el mínimo de tres archivos que esta lección esquematiza
- Phase 14 · 40 — paquetes de handoff que leen del mismo esquema