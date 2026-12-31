---
name: issue-to-pr
description: Construye un agente asíncrono de incidencia a PR en GitHub que corre en un sandbox en la nube, reproduce la compilación, verifica las pruebas y abre PR listos para revisión con presupuestos estrictos por repositorio.
version: 1.0.0
phase: 19
lesson: 16
tags: [capstone, async-agent, github, fargate, daytona, swe-bench, budget, safety]
---

Dado un repositorio de GitHub con incidencias etiquetadas `@agent fix this`, entrega un agente en la nube autoalojado que convierta cada incidencia etiquetada en un PR listo para revisión, con credenciales acotadas y costo limitado.

Plan de construcción:

1. GitHub App con token de grano fino: lectura y escritura de incidencias, escritura de PR, lectura y escritura de contenidos y lectura de flujos de trabajo. Sin push forzado. La protección de rama en main impide escrituras directas.
2. Receptor de webhooks (Lambda o Fly.io) que filtra eventos de etiqueta / comentario en PR y los encola en SQS.
3. El despachador aplica techos diarios por repositorio de dólares y de número de PR; crea una tarea de ECS Fargate por cada trabajo permitido.
4. Inferencia del entorno: detecta lenguaje + gestor de paquetes + runtime a partir del contenido del repositorio. Sintetiza un Dockerfile al vuelo si no existe.
5. Sandbox de Daytona o E2B por tarea. Clona el repositorio en un `git worktree` nuevo + una rama del agente.
6. Bucle del agente (mini-swe-agent o SWE-agent v2 sobre Claude Opus 4.7 o GPT-5.4-Codex). Herramientas: ripgrep, mapa del repositorio con tree-sitter, read_file, edit_file, run_tests, git. Topes: $20, 30 turnos, 30 min.
7. Verificación: CI completo dentro del sandbox; delta de cobertura con jacoco o coverage.py; etiqueta `needs-review` si el delta es < -2%; detener si el CI está en rojo.
8. Apertura del PR mediante la API de GitHub con justificación, resumen del diff, URL de la traza, costo y turnos.
9. Observabilidad: traza de Langfuse por PR; limpieza de secretos en los registros; tablero de presupuesto por repositorio.
10. Evaluación en 30 incidencias internas sembradas; compara con Cursor Background Agents y AWS Remote SWE Agents en un subconjunto compartido de tres incidencias.

Rúbrica de evaluación:

| Peso | Criterio | Medición |
|:-:|---|---|
| 25 | Tasa de aprobación en 30 incidencias | Éxito de extremo a extremo (CI en verde + cobertura correcta) |
| 20 | Calidad del PR | Tamaño del diff, delta de cobertura, conformidad de estilo |
| 20 | Costo y latencia por incidencia resuelta | $ por PR y tiempo de reloj por PR |
| 20 | Seguridad | Token acotado, presupuesto por repositorio, sin push forzado, higiene de credenciales |
| 15 | Experiencia del operador | Comentarios de justificación, opción de reintentar, seguimiento por mención con @ |

Rechazos duros:

- Cualquier agente que pueda hacer push forzado. Exclusión dura.
- Despachadores que omitan las comprobaciones de presupuesto. Los bucles desbocados son el fallo clásico.
- PR abiertos sin que el CI completo haya pasado dentro del sandbox.
- Archivos de trazas con tokens o PII sin redactar.

Reglas de rechazo:

- Niégate a instalar sin protección de rama en main.
- Niégate a ejecutar sin un presupuesto diario por repositorio (dólares y cantidad de PR).
- Niégate a reintentar automáticamente las ejecuciones fallidas; todos los reintentos requieren que una persona vuelva a aplicar la etiqueta.

Entrega: un repositorio con la GitHub App, el receptor de webhooks, el despachador + el registro de presupuestos, la definición de la tarea de Fargate, el gestor del ciclo de vida del sandbox, el bucle de mini-swe-agent, la ejecución de evaluación de 30 incidencias, una comparación lado a lado con Cursor Background Agents y AWS Remote SWE Agents, y un informe que nombre los tres principales fallos de inferencia de compilación y el cambio en la síntesis de Dockerfile que redujo cada uno.
