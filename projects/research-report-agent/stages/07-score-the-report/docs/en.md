# Puntúa los casos de prueba públicos

> Si no puedes ponerle un número, no puedes saber si tu siguiente cambio ayudó.

**Tipo:** Construcción
**Lenguajes:** Python
**Etapa:** 7 de 7 (stretch)
**Tiempo:** ~2 horas

## Qué vas a construir

`report_agent/evaluate.py`:

- `citation_precision(report)`: proporción de oraciones publicadas que superan la comprobación léxica de respaldo de citas.
- `source_recall(report, expected_docs)`: proporción de los documentos esperados que se entregan con cada pregunta y que citaste.
- `fact_coverage(report, key_facts)`: proporción de los hechos clave que aparecen en alguna oración.
- `evaluate(questions_path, corpus_dir)` devuelve un `Scorecard`, y `format_scorecard` lo imprime con un número final sobre 100.

```text
id      precision   recall   facts  state
----------------------------------------------
h1           1.00     1.00    1.00  completed
h2           1.00     1.00    1.00  completed
h3           1.00     1.00    1.00  completed
h4           1.00     1.00    0.50  completed
h5           1.00     1.00    0.50  completed
h6           1.00     0.50    0.00  completed
----------------------------------------------
mean         1.00     0.92    0.67
score 87.5 / 100
```

## Por qué importa

La precisión por sí sola es fácil de maximizar: publica una oración segura y todas las citas son correctas. El recall y la cobertura por sí solos también: copia todas las oraciones del corpus. Un informe útil necesita las tres, por eso la puntuación las pondera 0.4, 0.3 y 0.3.

Las métricas hacen preguntas distintas. La precisión prueba el respaldo de lo publicado, el recall prueba la selección de fuentes y la cobertura de hechos prueba el contenido útil. Informa de cada componente junto a la puntuación ponderada para que una mejora no pueda ocultar una regresión en otra parte.

## Los fixtures públicos hacen reproducible la línea base

`heldout/questions.json` contiene seis preguntas públicas de evaluación versionadas, cada una con documentos esperados y hechos clave. El nombre de la carpeta es histórico: estas preguntas son visibles para quienes aprenden y la implementación de referencia se desarrolló con ellas disponibles. La demostración del proxy de secretos es exactamente la pregunta h4, así que la puntuación no es una evaluación ciega o inédita.

Inspecciona tanto este archivo como `fixtures/questions.json` mientras aprendes las métricas. Mantén fijas las entradas de evaluación públicas al comparar cambios, registra las tres métricas y trata las mejoras como evidencia de regresión en estos ejemplos. Ajustar repetidamente contra ellos no establece generalización.

La línea base de referencia obtiene 87.5 / 100 en estos seis fixtures públicos. Cada oración publicada supera la comprobación léxica de precisión, pero varias preguntas pierden hechos esperados. Esta puntuación no establece el rendimiento en corpus arbitrarios ni en prosa escrita por un modelo.

```figure
pj-rra-scorecard
```

## Sigue el mecanismo

Una media macro da el mismo peso a cada pregunta. Una media micro favorecería en cambio a las preguntas con más oraciones. Este proyecto usa la primera para que un informe largo y fácil no ahogue a una pregunta corta y difícil. Mantén fijas las preguntas de evaluación al comparar cambios.

## Tu tarea

```python
class Scorecard:
    def mean(self, metric) -> float: ...
    def score(self) -> float: ...
def citation_precision(report, threshold=0.8) -> float: ...
def source_recall(report, expected_docs) -> float: ...
def fact_coverage(report, key_facts) -> float: ...
def evaluate(questions_path, corpus_dir, model=None) -> Scorecard: ...
def format_scorecard(card) -> str: ...
```

## Ejecuta las pruebas

```bash
python3 scripts/project_test.py research-report-agent --stage 7 --path my-report-agent
python3 projects/research-report-agent/solution/run_report.py \
  --eval projects/research-report-agent/heldout/questions.json --code my-report-agent
```

Las pruebas exigen una precisión de al menos 0.9, un recall de fuentes de al menos 0.6, una cobertura de hechos de al menos 0.4 y una puntuación de al menos 70.

## Resultado esperado

La etapa 7 supera 8 pruebas de Python y todas las etapas anteriores siguen pasando. La línea base de referencia sobre los fixtures públicos versionados imprime la tarjeta mostrada arriba: precisión 1.00, recall de fuentes 0.92, cobertura de hechos 0.67 y puntuación 87.5 / 100. Son resultados medidos sobre los fixtures, no garantías para otras entradas.

## Comprueba tu razonamiento

1. ¿Por qué el umbral de precisión aquí (0.8) es más estricto que el del crítico (0.6)?
2. Tu puntuación subió 5 puntos tras un cambio. ¿Qué comprobarías antes de creértelo?
3. ¿Qué métrica maximizaría un informe que solo dice "Containers are containers [S1]."?

## Para ir más lejos

- Mejora la puntuación de los fixtures públicos sin bajar la precisión, y documenta qué ejemplos mejoraron y cuáles empeoraron.
- Añade un juez de modelo que puntúe la legibilidad e infórmalo por separado de las métricas de anclaje.
- Para medir la generalización, pide a otra persona que prepare preguntas y etiquetas privadas separadas para un corpus nuevo. Congela tu implementación y tus umbrales antes de evaluarlas, y luego declara cuándo revisas o ajustas contra esos resultados.

## Caso resuelto de Orchard

Antes de programar, repasa las [estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y la [generación aumentada por recuperación](../../../../../phases/11-llm-engineering/06-rag/docs/en.md). Completa primero la [etapa 6](../../06-publish-the-report/docs/en.md).

Las preguntas versionadas son fixtures públicos de regresión. Mantén su puntuación separada de una evaluación sobre un corpus preparado de forma independiente. El escenario nuevo de Orchard prueba una actualización de política sin cambiar las preguntas públicas de aislamiento.

```text
same question + before corpus -> 60-minute claim
same question + after corpus -> 15-minute claim
comparison question mismatch -> reject
```

## Construye y revisa el resultado

Congela tus preguntas de evaluación antes de ajustar la recuperación. Guarda las métricas por componente y los fallos por pregunta junto al agregado.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py research-report-agent --stage 7 --path learning-artifacts/research-report-agent
```

Cuando las etapas acumulativas pasen, ejecuta tu artefacto sobre la entrada de muestra original desde la raíz del repositorio:

```bash
python3 projects/research-report-agent/solution/run_report.py "How long do Orchard guest tokens last?" --code learning-artifacts/research-report-agent --corpus projects/research-report-agent/examples/orchard/before --out orchard-before
python3 projects/research-report-agent/solution/run_report.py "How long do Orchard guest tokens last?" --code learning-artifacts/research-report-agent --corpus projects/research-report-agent/examples/orchard/after --compare orchard-before/report.json --out orchard-after
```

El modo por defecto usa planificación determinista y escritura extractiva. --model replay necesita --cassette. --model live usa RRA_LLM_BASE_URL, RRA_LLM_MODEL y RRA_LLM_API_KEY opcional solo para la planificación. El comportamiento de un servicio en vivo requiere una ejecución aparte con credenciales de la persona que llama. Las puntuaciones de los fixtures públicos no miden la generalización a casos no vistos.

## Qué investigar a continuación

¿Qué justificaría afirmar que el agente generaliza más allá de los fixtures publicados?
