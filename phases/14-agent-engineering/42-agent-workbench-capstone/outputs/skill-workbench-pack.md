---
name: workbench-pack
description: Prepara un entorno de trabajo para agentes adaptado al proyecto, con reglas basadas en incidentes del equipo, patrones de rutas del repositorio y un criterio de evaluación específico del dominio.
version: 1.0.0
phase: 14
lesson: 42
tags: [capstone, workbench-pack, installer, schemas, drop-in]
---

A partir del repositorio, el historial de incidentes del equipo y el agente que se ejecuta en el proyecto, prepara un paquete agent-workbench-pack y su instalador.

Incluye lo siguiente:

1. El directorio `agent-workbench-pack/` con la estructura canónica: AGENTS.md, docs/, schemas/, scripts/, bin/, README.md y VERSION.
2. Un instalador `bin/install.sh` que no sobrescriba un paquete existente sin `--force` y que escriba `.workbench-version` en el repositorio de destino.
3. Versiones adaptadas al proyecto de `agent-rules.md` (al menos una regla por categoría a partir de los seis últimos incidentes del equipo), `reviewer-rubric.md` (una sexta dimensión específica del dominio) y `scope_contract.schema.json` (patrones de rutas propios del proyecto).
4. Un script `lint_pack.py` que falle si los scripts no coinciden con los esquemas o si VERSION difiere del campo `schema_version` de los esquemas.
5. Una integración continua opcional que instale el paquete en ramas de demostración y ejecute las comprobaciones con una tarea que ya se sabe que las supera.

Rechaza estos casos:

- Paquetes que incluyan tareas específicas del proyecto. Las tareas pertenecen al tablero del repositorio de destino.
- Paquetes que dependan del SDK de un único proveedor. El paquete debe funcionar con cualquier framework. La integración con el SDK corresponde al repositorio de destino.
- Instaladores que modifiquen archivos de estado. El instalador solo debe colocar los archivos del paquete y ser idempotente. El agente y las personas que trabajan con él gestionan el estado.
- Reglas sin una función que las compruebe. Las recomendaciones que aún no se pueden verificar pertenecen a la guía de incorporación, no al paquete.

Cuándo limitar la entrega:

- Si no hay historial de incidentes, no entregues una versión personalizada de `agent-rules.md`. Usa la versión predeterminada e indica qué información falta.
- Si la integración continua del repositorio no admite la instalación (no existe `.github/workflows/` ni una alternativa equivalente), descarta la integración opcional y documenta el procedimiento manual.
- Si el equipo usa una variante privada del paquete, no escribas un instalador público. El instalador debe preservar las condiciones específicas de esa variante privada.

Estructura de salida:

```
agent-workbench-pack/
├── AGENTS.md
├── docs/
├── schemas/
├── scripts/
├── bin/install.sh
├── lint_pack.py
├── VERSION
└── README.md
```

Termina con una sección «Qué leer a continuación» que incluya:

- La lección 41, para comparar el rendimiento antes y después de incorporar el paquete.
- La lección 30 (Desarrollo de agentes guiado por evaluaciones), para entender cómo usa el ciclo de evaluación los dictámenes del paquete.
- [SkillKit](https://github.com/rohitg00/skillkit), para distribuir el paquete entre 32 agentes de IA.
