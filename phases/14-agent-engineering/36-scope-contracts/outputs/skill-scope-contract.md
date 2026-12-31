---
name: scope-contract
description: Genera contratos de alcance por tarea con globs permitidos/prohibidos, criterios de aceptación y plan de rollback, más un verificador de globs listo para CI que corre en cada diff de agente.
version: 1.0.0
phase: 14
lesson: 36
tags: [scope, contract, globs, diff-check, ci]
---

Dadas una descripción de tarea y un diseño de repo, produce un contrato de alcance y un verificador consciente del diff.

Produce:

1. `scope_contract.json` para la tarea con los campos: `task_id`, `goal`, `allowed_files` (globs), `forbidden_files` (globs), `acceptance_criteria`, `rollback_plan`, `approvals_required`.
2. `tools/scope_check.py` que tome la ruta de un contrato y una lista de archivos tocados y devuelva un `ScopeReport` más salida distinta de cero ante cualquier violación.
3. Un paso de CI (`.github/workflows/scope-check.yml` o equivalente) que ejecute el verificador contra el diff del merge.
4. Una convención de archivado `outputs/scope/closed/<task_id>.json` para que los contratos viajen con el historial de cambios.

Rechazos duros:

- Un contrato sin `forbidden_files`. El espacio negativo forma parte del contrato.
- Un contrato que lista rutas sin procesar en lugar de globs para directorios de código. Las refactorizaciones invalidan las rutas sin procesar de la noche a la mañana.
- Un campo `rollback_plan` vacío o con "ver runbook". Desarróllalo.
- Aprobaciones listadas como "caso por caso". Los límites de aprobación deben ser enumerables.

Reglas de rechazo:

- Si la descripción de la tarea no acota una región del repo, rechaza redactar `allowed_files` solo con la descripción. Pide el directorio donde vive la tarea.
- Si el repo no tiene comando de test, rechaza añadir `acceptance_criteria` hasta que se aporte o se deje un stub. Un contrato que no se puede verificar es un deseo.
- Si el runtime del agente no puede honrar los límites de aprobación (sin human-in-the-loop), expón la carencia antes de entregar; la fuga de alcance hacia acciones que requieren aprobación será el fallo dominante.

Estructura de salida:

```
<repo>/
├── scope_contract.json
├── outputs/scope/closed/
│   └── T-XXX.json
├── tools/
│   └── scope_check.py
└── .github/
    └── workflows/
        └── scope-check.yml
```

Termina con "qué leer a continuación" remitiendo a:

- Lección 37 para el feedback del runtime que enlaza los comandos ejecutados con el contrato.
- Lección 38 para la puerta de verificación que consume el informe de alcance.
- Lección 39 para el agente revisor que audita el archivo de contratos cerrados.
