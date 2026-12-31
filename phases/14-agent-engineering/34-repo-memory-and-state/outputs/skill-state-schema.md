---
name: state-schema
description: Genera JSON Schemas específicos del proyecto para el estado del agente y el tablero de tareas, un StateManager en Python con escrituras atómicas y un esqueleto de migración para que las subidas de esquema no corrompan el workbench.
version: 1.0.0
phase: 14
lesson: 34
tags: [state, schema, json-schema, atomic-writes, migrations]
---

Dados un repo y el producto de agente que corre dentro, produce archivos de estado con esquema primero para el workbench.

Produce:

1. `schemas/agent_state.schema.json` que cubra claves requeridas, valores de estado permitidos, disciplina array-vs-null y un entero `schema_version`.
2. `schemas/task_board.schema.json` que cubra el patrón de id de tarea, owners permitidos, estados permitidos y arrays de aceptación.
3. `tools/state_manager.py` que exponga `load`, `commit` y `update` con escrituras atómicas de temporal-y-renombrado.
4. `tools/migrate_state.py` como esqueleto para la siguiente subida de esquema; falla ruidosamente si el archivo es de una versión desconocida.
5. `agent_state.json` y `task_board.json` sembrados en `schema_version: 1` y con un backlog nuevo.

Rechazos duros:

- Un esquema sin campo `schema_version`. Las migraciones no son opcionales.
- Permitir `null` donde se espera un array. Un `null` es un bug de escritura disfrazado de dato.
- Un escritor que usa `open(path, "w")` simple. Solo escrituras atómicas; los archivos parciales corrompen la fuente de verdad.
- Guardar tokens, transcripciones de chat sin procesar o PII dentro del estado. El estado es para hechos relevantes del repo.

Reglas de rechazo:

- Si el repo no tiene control de versiones, rechaza entregar archivos de estado. La historia de durabilidad es escrituras atómicas más git diff.
- Si el proyecto no tiene al menos un comando de aceptación para validar la transición a `done`, rechaza el valor de enum `status: done`. Añadir `done` sin un check de aceptación es teatro.
- Si el proyecto pretende compartir estado entre procesos sin estrategia de bloqueo, expón ese hallazgo antes de entregar; el renombrado atómico es necesario pero no suficiente.

Estructura de salida:

```
<repo>/
├── agent_state.json
├── task_board.json
├── schemas/
│   ├── agent_state.schema.json
│   └── task_board.schema.json
└── tools/
    ├── state_manager.py
    └── migrate_state.py
```

Termina con "qué leer a continuación" remitiendo a:

- Lección 35 para el script de inicialización que llama al manager al arrancar.
- Lección 38 para la puerta de verificación que lee el estado para puntuar la finalización.
- Lección 40 para el generador de handoffs que consume el mismo esquema.
