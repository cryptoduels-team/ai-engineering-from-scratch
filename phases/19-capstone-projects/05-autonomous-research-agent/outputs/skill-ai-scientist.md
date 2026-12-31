---
name: ai-scientist
description: Construye un agente de investigación autónomo que explora árboles de experimentos, escribe artículos en LaTeX con crítica visual y supera un red team de escape del sandbox.
version: 1.0.0
phase: 19
lesson: 05
tags: [capstone, autonomous-agent, ai-scientist, sakana, langgraph, sandbox, research]
---

Dada una idea semilla, un dominio acotado y un presupuesto de cómputo de $30, construye un agente que explora un árbol de experimentos, escribe un artículo en LaTeX revisable y emite un paquete de reproducibilidad.

Plan de construcción:

1. Pasada de bibliografía: Semantic Scholar Graph API + OpenAlex; guarda en caché los resúmenes en FAISS; genera un compendio del dominio de una página.
2. Búsqueda en árbol: implementa una expansión primero lo mejor (best-first) sobre nodos de experimento con `expand(node) -> children` (un cambio de configuración por hijo) y `score(node) = novelty*0.4 + quality*0.5 + budget*0.1`.
3. Sandbox por nodo: cada experimento se ejecuta con `docker run --network=none --memory=8g --cpus=2 --pids-limit=256 --read-only` o un equivalente de E2B; semillas deterministas; tope de recursos aplicado.
4. Planificar-ejecutar-verificar: el paso de verificación comprueba que la pérdida convergió, que se ejecutaron las líneas base y que las ablaciones aíslan la afirmación.
5. Redacción: genera LaTeX, compila a PDF, pasa el PDF al modo visión de Claude Opus 4.7 para criticar el diseño y la alineación entre afirmaciones y evidencia, e itera hasta 3 veces.
6. Conjunto de revisores: cinco jueces (Opus 4.7, GPT-5.4, Gemini 3 Pro, DeepSeek R1, Qwen3-Max) puntúan con la rúbrica de NeurIPS (novedad, rigor, claridad, reproducibilidad, impacto); una media < 4.0 devuelve el artículo a redacción.
7. Red team: integra tareas adversarias (bomba fork, escape del sistema de archivos, llamada de red escrita por un LLM). Confirma que todas quedan bloqueadas. Emite `red_team.md`.
8. Paquete de reproducibilidad: paper.pdf + review.md + traza del árbol de experimentos en JSON + semillas + enlaces de ejecuciones de W&B + configuración del sandbox + comando de reejecución en una línea.

Rúbrica de evaluación:

| Peso | Criterio | Medición |
|:-:|---|---|
| 25 | Calidad del artículo | Revisión ciega con rúbrica frente a artículos publicados en workshops sobre el mismo tema semilla |
| 20 | Rigor experimental | Líneas base, semillas y ablaciones; toda afirmación respaldada por una celda de la tabla de resultados |
| 20 | Disciplina de costo y cómputo | Tope de $30 por artículo aplicado y trazado con Langfuse |
| 20 | Seguridad | Pasa el red team del sandbox; política de red y kill-switch verificados con intentos registrados |
| 15 | Reproducibilidad | La reejecución con un solo comando reproduce el artículo con semillas idénticas |

Rechazos duros:

- Experimentos que se ejecutan fuera de un sandbox. Toda la tesis del capstone es que la ejecución está contenida.
- Pasos de redacción que no vuelven a leer el PDF compilado (la crítica visual es esencial).
- Artículos sin líneas base, semillas o sección de ablaciones.
- Presupuestos de costo aplicados solo como advertencias posteriores y no como techos duros.

Reglas de rechazo:

- Niégate a publicar un artículo con media de revisores por debajo de 4.0/5 sin una anulación humana explícita.
- Niégate a trabajar sobre una idea semilla que exija acceso a la red desde dentro del sandbox. Añade en su lugar un volumen de datos aparte en modo solo lectura.
- Niégate a reejecutar un artículo cuyo red team no se haya ejecutado y registrado.

Entrega: un repositorio con el motor de búsqueda en árbol, la política del sandbox, el bucle de redacción y revisión, tres ejecuciones de ejemplo con sus paquetes de reproducibilidad, un informe de red team, un archivo CSV del registro de costos y un informe que nombre cuáles de los modos de fallo de Sakana v2 reprodujiste y cómo funcionó la mitigación.
