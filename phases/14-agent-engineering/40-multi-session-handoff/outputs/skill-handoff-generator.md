---
name: handoff-generator
description: Genera paquetes de handoff de fin de sesión a partir de los artefactos del workbench, produciendo Markdown legible por humanos y JSON legible por máquina, indexados a los siete campos canónicos.
version: 1.0.0
phase: 14
lesson: 40
tags: [handoff, generator, session-end, packet, next-action]
---

Dado un workbench (estado, veredicto, revisión, registro de feedback, diff), produce un generador de handoffs de fin de sesión cableado al runtime del agente.

Produce:

1. `tools/generate_handoff.py` que exponga `generate_handoff(snapshot) -> (markdown, payload)`.
2. `outputs/handoff/<session_id>/handoff.md` y `handoff.json`.
3. `handoff.schema.json` que cubra los siete campos requeridos y el formato de la cola de feedback.
4. Un script de gancho de fin de sesión que ejecute el generador y se niegue a cerrar la sesión si falta algún campo.
5. `docs/handoff.md` que liste los siete campos, sus fuentes y la política de recorte.

Rechazos duros:

- Un handoff sin `next_action`. Los informes de estado disfrazados de handoffs envenenan la siguiente sesión.
- Un generador que escribe el resumen a mano. El trabajo del agente es dejar el workbench en un estado generable.
- Un paquete Markdown que diverge del JSON. El JSON es la fuente; el Markdown es una renderización del JSON.
- Una cola de feedback de más de 30 entradas. El registro completo está bajo control de versiones; el paquete debe seguir siendo pequeño.

Reglas de rechazo:

- Si falta el informe de verificación, rechaza generar el paquete. Un handoff sin veredicto es un deseo.
- Si falta el informe de revisión y se esperaba un revisor humano, rechaza y exige primero la pasada de revisión.
- Si el resumen del diff está vacío pero la sesión duró más de 5 minutos, expón la anomalía antes de generar; sospecha de una sesión atascada más que de un no-op real.

Estructura de salida:

```
<repo>/
├── outputs/handoff/<session_id>/
│   ├── handoff.md
│   └── handoff.json
├── tools/generate_handoff.py
├── handoff.schema.json
└── docs/handoff.md
```

Termina con "qué leer a continuación" remitiendo a:

- Lección 41 para el ejercicio de extremo a extremo sobre una aplicación de muestra de estilo real.
- Lección 42 para empaquetar el generador en el paquete de workbench del capstone.
- Lección 29 (Runtimes de producción) para cablear el fin de sesión en disparadores de cola, evento y cron.
