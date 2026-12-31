# Puntúa salidas grabadas sin un modelo

**Etapa 2 de 4.** Python. Planifica unas 2 horas.

Grabar y reproducir aísla al evaluador de la disponibilidad del modelo y de la varianza del muestreo. Cada respuesta se puntúa contra cada comprobación; un caso aprueba solo cuando todas sus comprobaciones aprueban. Las respuestas faltantes son fallos.

Las comprobaciones de subcadena literal distinguen mayúsculas por diseño. Normalizar mayúsculas o puntuación cambiaría la aserción, así que haz explícitas esas transformaciones en un tipo de comprobación aparte cuando haga falta.

```figure
pj-prompt-regression-tester-2
```

Referencia principal: [Referencia técnica principal](https://docs.python.org/3/library/difflib.html).

## Caso Orchard resuelto

Antes de programar, repasa [Estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y [Salidas estructuradas](../../../../../phases/11-llm-engineering/03-structured-outputs/docs/en.md). Completa primero la [etapa 1](../../01-validate-cases/docs/en.md).

Una respuesta JSON válida puede seguir omitiendo su fuente. Puntúa cada aserción y conserva los resultados individuales para que quien mantiene el código vea qué promesa falló.

```text
response: {"answer":"ready"}
json -> true
contains("source:") -> false
case passed -> false
```

## Construye e inspecciona

Evalúa primero la lista de comprobaciones y luego aplica `all()`. Una respuesta faltante no debe convertirse en una lista de comprobaciones vacía que apruebe.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py prompt-regression-tester --stage 2 --path learning-artifacts/prompt-regression-tester
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Investiga a continuación

¿Convertir la respuesta a minúsculas antes de una comprobación `excludes` cambiaría el contrato de `API_KEY`?
