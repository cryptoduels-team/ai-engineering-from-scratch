---
name: migration-agent
description: Construye un agente de migración de código a nivel de repositorio que combina recetas deterministas con un bucle de agente de respaldo, supera MigrationBench y publica una taxonomía de fallos.
version: 1.0.0
phase: 19
lesson: 09
tags: [capstone, code-migration, openrewrite, libcst, migrationbench, agent, sandbox]
---

Dado un repositorio Java 8 o Python 2, produce una rama migrada (a Java 17 o Python 3.12) con una suite de pruebas en verde y una regresión de cobertura mínima. Evalúa sobre el subconjunto de 50 repositorios de MigrationBench.

Plan de construcción:

1. Pasada determinista: OpenRewrite (Java) o libcst (Python) aplican primero las reescrituras mecánicas. Confirma como el commit "recipe" con un diff limpio.
2. Sandbox de Daytona: entorno de ejecución objetivo preinstalado; compilación por rama; montaje del código en solo lectura.
3. Bucle del agente: LangGraph u OpenAI Agents SDK sobre Claude Opus 4.7 + GPT-5.4-Codex. Herramientas: `run_build`, `read_file`, `edit_file`, `run_test`, `git_diff`. Clasifica el fallo (dependencia, sintaxis, pruebas, herramienta de compilación), aplica la corrección específica y vuelve a ejecutar.
4. Topes de presupuesto: 30 min, $8, 20 turnos. Superar cualquiera detiene el proceso y registra el caso como `budget_exhausted` con el diff actual.
5. Puerta de pruebas y cobertura: primero compilación en verde, luego pruebas en verde; la cobertura no debe caer más de 2%.
6. Abre el PR con el commit de receta + los commits del agente + un comentario de resumen.
7. Taxonomía de fallos: etiqueta por repositorio tomada de `{dep_upgrade_required, build_tool_drift, custom_annotation, test_flake, syntax_edge_case, budget_exhausted, coverage_regression}`.
8. Ejecución de 50 repositorios en MigrationBench; publica tasa de aprobación por clase, costo por repositorio y preservación de cobertura; compara con la línea base solo determinista.

Rúbrica de evaluación:

| Peso | Criterio | Medición |
|:-:|---|---|
| 25 | Tasa de aprobación en MigrationBench | pass@1 en el subconjunto de 50 repositorios |
| 20 | Preservación de la cobertura de pruebas | Delta medio de cobertura frente a la rama base |
| 20 | Costo por repositorio migrado | $ por repositorio medio en ejecuciones aprobadas |
| 20 | Integración agente / herramienta determinista | Fracción de correcciones hechas por OpenRewrite frente al agente |
| 15 | Informe de análisis de fallos | Completitud de la taxonomía con ejemplos |

Rechazos duros:

- Pipelines que omiten la pasada determinista. OpenRewrite resuelve el 70-80% mecánico más barato y de forma más fiable que cualquier agente.
- Regresiones de cobertura superiores al 2% tratadas como aprobadas.
- PR que empaquetan cambios mecánicos y del agente en un solo commit. Deben ir separados.
- Informar la tasa de aprobación sin una línea base emparejada solo determinista sobre los mismos 50 repositorios.

Reglas de rechazo:

- Niégate a hacer push forzado de una rama migrada sobre la base. Siempre una rama nueva + PR.
- Niégate a abrir un PR cuyo CI no haya pasado a verde en el sandbox.
- Niégate a trabajar sobre repositorios corporativos sin licencia explícita para modificarlos.

Entrega: un repositorio con el pipeline de migración de dos capas, los registros de la ejecución de 50 repositorios de MigrationBench, el tablero de la taxonomía de fallos, una ejecución de línea base emparejada solo determinista y un informe sobre las tres clases de fallo más comunes y el cambio de receta que eliminaría cada una.
