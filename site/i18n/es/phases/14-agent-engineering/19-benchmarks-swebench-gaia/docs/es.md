# Benchmarks: SWE-bench, GAIA, AgentBench

> Tres benchmarks sirven de ancla para la evaluación de agentes en 2026. SWE-bench pone a prueba la aplicación de parches de código. GAIA pone a prueba el uso de herramientas generalista. AgentBench pone a prueba el razonamiento en múltiples entornos. Conoce su composición, su historia de contaminación y lo que no miden.

**Tipo:** Aprendizaje
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14 · 06 (Uso de herramientas)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Nombrar el harness de tests de SWE-bench (FAIL_TO_PASS) y explicar por qué usa los tests unitarios como compuerta.
- Explicar por qué existe SWE-bench Verified (OpenAI, 500 tareas) y qué elimina.
- Describir el diseño de GAIA: simple para los humanos, difícil para la IA; tres niveles de dificultad.
- Nombrar los ocho entornos de AgentBench y su principal bloqueo para los LLM de código abierto.
- Resumir el hallazgo de contaminación de SWE-bench+ y sus implicaciones.

## El problema

Los leaderboards te dicen qué modelo gana en un benchmark. No te dicen:

- Si el benchmark está contaminado (soluciones en los datos de entrenamiento, fuga de tests).
- Si el benchmark mide lo que a ti te importa (código frente a navegación frente a generalista).
- Si el evaluador es robusto (coincidencia de AST, comprobaciones de estado, revisión humana).

Conoce los tres benchmarks de anclaje y sus modos de fallo antes de citar una cifra.

## El concepto

### SWE-bench (Jimenez et al., ICLR 2024 oral)

- 2,294 issues reales de GitHub de 12 repositorios populares de Python.
- El agente recibe: la base de código en el commit previo a la corrección + la descripción del issue en lenguaje natural.
- El agente produce: un parche.
- Evaluador: aplicar el parche y ejecutar la suite de tests del repositorio. El parche debe hacer pasar los tests FAIL_TO_PASS (antes fallando, ahora pasando) sin romper los tests PASS_TO_PASS.

SWE-agent (Yang et al., 2024) alcanzó un 12.5% en su lanzamiento al poner el énfasis en las interfaces agente-computadora (comandos del editor de archivos, sintaxis de búsqueda que el modelo entiende).

### SWE-bench Verified

OpenAI, agosto de 2024. Subconjunto de 500 tareas curado por humanos. Elimina issues ambiguos, tests poco fiables y tareas en las que la corrección no estaba clara. Es el benchmark principal para la pregunta "¿tu agente entrega parches reales?".

### Contaminación

- Más del 94% de los issues de SWE-bench son anteriores a las fechas de corte de la mayoría de los modelos.
- **SWE-bench+** halló que el 32.67% de los parches exitosos tenían la solución filtrada en el texto del issue (el modelo veía la corrección en la descripción), y que el 31.08% eran sospechosos por una cobertura de tests débil.
- Verified es más limpio, pero no está libre de contaminación.

Implicación práctica: un modelo que puntúa 50% en SWE-bench puede puntuar 35% en SWE-bench+. Reporta siempre ambos si declaras rendimiento en SWE-bench.

### GAIA (Mialon et al., noviembre de 2023)

- 466 preguntas; 300 se conservaron para el leaderboard privado en huggingface.co/gaia-benchmark.
- Filosofía de diseño: "conceptualmente simple para los humanos (92%) pero difícil para la IA (GPT-4 con plugins: 15%)".
- Evalúa razonamiento, multimodalidad, web y uso de herramientas.
- Tres niveles de dificultad; el Nivel 3 exige cadenas largas de herramientas a través de modalidades.

GAIA es lo que ejecutas para medir la "capacidad generalista". No lo confundas con los benchmarks específicos de código.

### AgentBench (Liu et al., ICLR 2024)

- 8 entornos que abarcan código (Bash, DB, KG), juegos (Alfworld, LTP), web (WebShop, Mind2Web) y generación abierta.
- Multi-turno, con ~4k-13k turnos por split.
- Hallazgo principal: el razonamiento a largo plazo, la toma de decisiones y el seguimiento de instrucciones son los bloqueos para que los LLM de código abierto (OSS) alcancen a los comerciales.

### Lo que estos no miden

- El costo operativo real (tokens, tiempo de reloj).
- El comportamiento de seguridad en condiciones adversarias.
- El rendimiento en tu dominio (usa tus propias evals, Lección 30).
- Los fallos de cola (los benchmarks promedian; a los operadores de producción les importa el peor 1%).

### Dónde falla el benchmarking

- **Fijación en un solo número.** Un 50% en SWE-bench te dice menos que la distribución P50/P75/P95 de costo + pasos.
- **Declaraciones contaminadas.** Reportar SWE-bench sin mencionar Verified o SWE-bench+ es engañoso.
- **El benchmark como objetivo de desarrollo.** Optimizar para el benchmark diverge de la utilidad en producción.

```figure
ae-swebench-gate
```

## Constrúyelo

`code/main.py` implementa un harness de juguete al estilo de SWE-bench:

- Tareas sintéticas de corrección de bugs (3 tareas).
- Un "agente" basado en un script que propone parches.
- Un ejecutor de tests que comprueba FAIL_TO_PASS (el bug ahora está corregido) y PASS_TO_PASS (nada roto).
- Un clasificador de dificultad al estilo de GAIA basado en la profundidad de descomposición de la pregunta.

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

La salida muestra la tasa de resolución por tarea + por dificultad y hace concretas las reglas del evaluador.

## Úsalo

- **SWE-bench Verified** para agentes de código. Reporta siempre las puntuaciones de Verified.
- **GAIA** para agentes generalistas. Usa el split del leaderboard privado.
- **AgentBench** para comparaciones en múltiples entornos.
- **Evals personalizadas** (Lección 30) para la forma real de tu producto.

## Pásalo a producción

`outputs/skill-benchmark-harness.md` construye un harness al estilo de SWE-bench para cualquier par de base de código y tarea, con compuertas FAIL_TO_PASS / PASS_TO_PASS.

## Ejercicios

1. Adapta el harness de juguete para que corra en un repositorio real (elige uno tuyo). Escribe 3 tests FAIL_TO_PASS para bugs conocidos.
2. Añade una métrica de conteo de pasos. En tus 3 tareas, ¿cuántos pasos del agente hay por resolución?
3. Lee el paper de SWE-bench+. Implementa una comprobación de fuga de solución (comparación por patrones del texto del issue contra el diff).
4. Descarga una pregunta de GAIA del split público. Traza qué haría un agente de clase GPT-4. ¿Qué herramientas necesita?
5. Lee el desglose por entorno de AgentBench. ¿Qué entorno refleja la superficie de tu producto? ¿Cómo se ve el "SOTA" allí?

## Términos clave

| Término | Lo que dice la gente | Lo que en realidad significa |
|------|----------------|------------------------|
| SWE-bench | "Benchmark de agentes de código" | 2,294 issues de GitHub; el parche debe hacer pasar los tests FAIL_TO_PASS |
| SWE-bench Verified | "SWE-bench limpio" | 500 tareas curadas por humanos, OpenAI |
| FAIL_TO_PASS | "Compuerta de corrección" | Tests que antes fallaban y deben pasar tras el parche |
| PASS_TO_PASS | "Compuerta de no regresión" | Tests que ya pasaban y deben seguir pasando |
| GAIA | "Benchmark generalista" | 466 preguntas multi-herramienta, fáciles para humanos / difíciles para la IA |
| AgentBench | "Benchmark multi-entorno" | 8 entornos; multi-turno de horizonte largo |
| Contaminación | "Fuga del conjunto de entrenamiento" | Tareas del benchmark presentes en el entrenamiento del modelo |
| SWE-bench+ | "Auditoría de contaminación" | 32.67% de fuga de solución detectada en parches exitosos de SWE-bench |

## Lecturas adicionales

- [Jimenez et al., SWE-bench (arXiv:2310.06770)](https://arxiv.org/abs/2310.06770) — el benchmark original
- [OpenAI, SWE-bench Verified](https://openai.com/index/introducing-swe-bench-verified/) — el subconjunto curado
- [Mialon et al., GAIA (arXiv:2311.12983)](https://arxiv.org/abs/2311.12983) — benchmark generalista
- [Liu et al., AgentBench (arXiv:2308.03688)](https://arxiv.org/abs/2308.03688) — suite multi-entorno