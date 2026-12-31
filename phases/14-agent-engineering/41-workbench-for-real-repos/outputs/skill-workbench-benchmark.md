---
name: workbench-benchmark
description: Ejecuta la misma tarea por pipelines de solo prompt y guiados por workbench sobre la aplicación de muestra del propio proyecto, y emite un informe antes/después de cinco resultados.
version: 1.0.0
phase: 14
lesson: 41
tags: [benchmark, before-after, evaluation, workbench, sample-app]
---

Dados un repo, un producto de agente y una aplicación de muestra pequeña, produce un arnés de evaluación portátil que compare el pipeline de solo prompt con el guiado por workbench.

Produce:

1. `eval/sample_app/`: una aplicación de muestra mínima viable extraída del dominio del proyecto.
2. `eval/run_prompt_only.py` y `eval/run_workbench.py`, cada uno toma una descripción de tarea y devuelve un `TaskOutcome`.
3. `eval/report.py` que ejecute ambos pipelines y escriba `before-after-report.md` más `comparison.json`.
4. Un flujo de trabajo de CI que falle cuando los resultados del workbench regresen sobre una suite de tareas fija.
5. `docs/benchmark.md` que explique los cinco resultados y qué cuenta como regresión.

Rechazos duros:

- Un benchmark con un solo pipeline. La comparación es el objetivo entero.
- Resultados expresados como porcentajes sin denominador. Reporta siempre `n / m`.
- Una aplicación de muestra sobre la que se entrenó el producto de agente. Usa un fixture ajustado al dominio.
- Informes que ocultan falsos negativos. Las tareas donde el solo prompt fue más rápido deben enumerarse.

Reglas de rechazo:

- Si el proyecto no tiene comando de aceptación, rechaza entregar el benchmark. No hay nada que medir.
- Si el pipeline de workbench tarda más de 3x el de solo prompt en la tarea mediana, expón ese hallazgo; la simplificación la necesita el workbench, no el modelo.
- Si el arnés no puede correr sin conexión, rechaza cablearlo a CI. La inestabilidad de red corromperá la comparación.

Estructura de salida:

```
<repo>/
├── eval/
│   ├── sample_app/
│   ├── run_prompt_only.py
│   ├── run_workbench.py
│   └── report.py
├── outputs/eval/
│   ├── before-after-report.md
│   └── comparison.json
├── docs/benchmark.md
└── .github/workflows/benchmark.yml
```

Termina con "qué leer a continuación" remitiendo a:

- Lección 42 para el paquete del capstone que agrupa cada superficie que usa el pipeline de workbench.
- Lección 19 (SWE-bench, GAIA, AgentBench) para los macro benchmarks que esto complementa.
- Lección 30 (Desarrollo de agentes guiado por evaluaciones) para los bucles de evaluación continuos una vez cableado el benchmark.
