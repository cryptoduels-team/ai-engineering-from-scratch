# Condiciona las publicaciones a tolerancias explícitas

**Etapa 4 de 4.** Python. Planifica unas 2 horas.

Una regla de publicación convierte mediciones en una decisión. Exige una fracción mínima de aprobación y un número máximo de regresiones. Comprueba primero el dominio de los umbrales: `NaN` y los valores fuera de rango no deben desactivar la puerta.

Un conjunto vacío falla en cerrado. Una decisión de publicación con cero evidencia no es lo mismo que una publicación con cero fallos. La salida conserva sus mediciones junto a la decisión para su revisión.

```figure
pj-prompt-regression-tester-4
```

Referencia principal: [Referencia técnica principal](https://docs.python.org/3/library/difflib.html).

## Caso Orchard resuelto

Antes de programar, repasa [Estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y [Salidas estructuradas](../../../../../phases/11-llm-engineering/03-structured-outputs/docs/en.md). Completa primero la [etapa 3](../../03-pair-revisions/docs/en.md).

Tu puerta de publicación es una política ejecutable. Con tres casos y una regresión, una candidata queda bloqueada aunque sus otras respuestas mejoren. Guarda el JSON y el diff en Markdown como artefactos de CI.

```text
cases=3; candidate passes=2; regressions=1
minimum pass fraction=1; regression budget=0
decision=block; CLI exit=1
```

## Construye e inspecciona

Comprueba que los umbrales son finitos y que el conjunto no está vacío antes de comparar números. El código de salida debe coincidir con la decisión informada.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py prompt-regression-tester --stage 4 --path learning-artifacts/prompt-regression-tester
```

Cuando aprueben las etapas acumulativas, ejecuta tu artefacto con la muestra original desde la raíz del repositorio:

```bash
python3 learning-artifacts/prompt-regression-tester/cli.py projects/prompt-regression-tester/examples/cases.json projects/prompt-regression-tester/examples/baseline.json projects/prompt-regression-tester/examples/candidate.json --out prompt-diff.json --markdown prompt-diff.md
```

Las grabaciones provistas son fixtures creados para este proyecto. La herramienta compara respuestas grabadas; no llama a un modelo ni establece corrección semántica. Los archivos JSON de casos y respuestas son la interfaz pública. Una puerta bloqueada sale con código 1.

## Investiga a continuación

¿Qué aserción agregarías después de un incidente real de soporte y cómo conservarías la procedencia de su grabación?
