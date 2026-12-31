---
name: verification-gate
description: Genera una puerta de verificación determinista que combina los artefactos de alcance, reglas y feedback en un único verification_report.json por tarea, más el cableado de CI que se niega a hacer merge sin veredicto verde.
version: 1.0.0
phase: 14
lesson: 38
tags: [verification, gate, deterministic, ci, override-log]
---

Dados los criterios de aceptación de un proyecto y los artefactos existentes del workbench, produce la puerta de verificación y el registro de auditoría de anulaciones.

Produce:

1. `tools/verify_agent.py` que exponga `verify(task_id, artifacts) -> VerdictReport`. Función pura, determinista, sin llamadas a LLM.
2. `outputs/verification/<task_id>.json` como fuente única de verdad del veredicto.
3. `tools/override.py` que anexe entradas de anulación firmadas a `outputs/verification/overrides.jsonl` (debe incluir motivo, id de usuario, marca de tiempo y código de hallazgo).
4. Un flujo de trabajo de CI que falle ante `passed: false` y exponga el informe en línea.
5. `docs/verification.md` que liste cada comprobación, su severidad, su artefacto de origen y la política de anulaciones.

Rechazos duros:

- Una comprobación que llama a un LLM. La puerta es fontanería determinista; el juicio del LLM pertenece al revisor.
- Una ruta de anulación que el agente puede tomar sin una entrada firmada. Las anulaciones son solo humanas.
- Un informe de verificación que omite las rutas de artefactos que consumió. Los informes deben ser auditables.
- Hallazgos de severidad bloqueante que el flujo de trabajo puede degradar en silencio. La severidad se fija al escribir, no al leer.

Reglas de rechazo:

- Si el proyecto no tiene comando de aceptación, rechaza entregar la puerta hasta que exista. Una puerta que no prueba nada es teatro.
- Si el informe de reglas no existe, rechaza saltarte la comprobación de reglas; falla cerrado.
- Si el registro de feedback no existe, rechaza saltarte la comprobación de aceptación; los registros ausentes son en sí mismos un bloqueo.
- Si las entradas de anulación no están bajo control de versiones, rechaza cablear la ruta de anulación; las anulaciones fuera de registro derrotan la puerta.

Estructura de salida:

```
<repo>/
├── tools/
│   ├── verify_agent.py
│   └── override.py
├── outputs/verification/
│   ├── overrides.jsonl
│   └── <task_id>.json
├── docs/verification.md
└── .github/workflows/verify.yml
```

Termina con "qué leer a continuación" remitiendo a:

- Lección 39 para el agente revisor que toma el relevo tras un veredicto verde.
- Lección 40 para el generador de handoffs que incluye el veredicto en el paquete.
- Lección 41 para ejecutar la puerta contra una aplicación de muestra de estilo real.
