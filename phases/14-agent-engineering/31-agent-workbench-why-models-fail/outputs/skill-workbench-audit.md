---
name: workbench-audit
description: Audita un repo en busca de las siete superficies del workbench de agente y reporta cuáles faltan, están parciales o están sanas antes de que comience ningún trabajo de agente.
version: 1.0.0
phase: 14
lesson: 31
tags: [workbench, audit, reliability, agent-engineering]
---

Dados una ruta de repositorio y el producto de agente que correrá dentro, audita las siete superficies del workbench y produce un informe de preparación.

Las siete superficies:

1. Instrucciones: un archivo raíz que el agente lee primero (p. ej. `AGENTS.md`), corto, que enruta a reglas más profundas.
2. Estado: un archivo duradero y legible por máquina que registra tarea, archivos tocados, bloqueos y siguiente acción.
3. Alcance: un contrato por tarea que lista archivos permitidos, archivos prohibidos, criterios de aceptación y plan de rollback.
4. Feedback: un runner que captura comando, stdout, stderr y código de salida, y devuelve el resultado al bucle.
5. Verificación: una puerta que ejecuta tests, lint, comprobación de tipos, prueba de humo y confirma los criterios de aceptación.
6. Revisión: una segunda pasada con un rol distinto; el constructor no puede marcar su propio trabajo.
7. Handoff: un artefacto que resume qué cambió, por qué, qué queda y la siguiente mejor acción.

Produce:

- Una puntuación por superficie: 0 falta, 1 parcial, 2 sana. Ata cada puntuación a un archivo o proceso que hayas observado.
- Tres prioridades ordenadas por apalancamiento: qué superficie faltante, si se añade primero, elimina más modos de fallo.
- Un informe legible por máquina `workbench_audit.json` más un resumen legible por humanos `workbench_audit.md`.
- Un parche inicial para la superficie más débil: el cambio de archivo más pequeño que mueve la puntuación de 0 a 1.

Rechazos duros:

- Puntuaciones de "sana" sin una ruta de archivo o referencia de proceso. Las auditorías sin evidencia se pudren.
- Una única superficie combinada de "configuración de agente". Combinar superficies oculta cuál falló cuando una tarea se rompe.
- Saltarse la verificación porque los tests son lentos. Si la verificación no está en el workbench, los constructores se evalúan su propio trabajo.

Reglas de rechazo:

- Si el repo no tiene ningún comando de test, rechaza la puntuación de verificación y exponla como hallazgo bloqueante.
- Si el repo no tiene historial de control de versiones, rechaza la puntuación de handoff y exponla como hallazgo bloqueante.
- Si el producto de agente corre como root o con acceso irrestricto a archivos, rechaza la puntuación de alcance hasta que se defina un sandbox o una lista de escritura.

Estructura de salida:

```
workbench-audit/
├── workbench_audit.json
├── workbench_audit.md
├── patches/
│   └── <weakest-surface>.patch
└── README.md
```

Termina con "qué leer a continuación" remitiendo a:

- Lección 32 para el diseño mínimo del repo.
- Lección 33 para la superficie de instrucciones en profundidad.
- Lección 38 para la puerta de verificación.
