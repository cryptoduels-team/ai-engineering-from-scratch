# Mide la recuperación antes de agregar embeddings

**Etapa 4 de 4.** Python. Planifica unas 2 horas.

Una demostración de recuperación necesita una puntuación ligada a una tarea. Para cada consulta etiquetada, mide si el documento esperado aparece entre los primeros `k` resultados. Promedia esas coincidencias independientes para obtener la exhaustividad en `k`.

Este diminuto fixture etiquetado es público y determinista. Una puntuación perfecta aquí no puede establecer calidad en notas nuevas. Conserva un conjunto aparte con tus propias paráfrasis antes de decidir si la expansión por sinónimos basta.

```figure
pj-semantic-notes-search-4
```

Referencia principal: [Referencia técnica principal](https://nlp.stanford.edu/IR-book/html/htmledition/the-vector-space-model-for-scoring-1.html).

## Caso Orchard resuelto

Antes de programar, repasa [Estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y [Gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md). Completa primero la [etapa 3](../../03-rank-queries/docs/en.md).

Mide si la nota pretendida aparece cerca de la cima antes de agregar un backend de recuperación distinto. Las notas provistas cubren despliegue, restauración y Wi-Fi de invitados, así que un alias puede ayudar a un tema mientras perjudica a otro.

```text
labels: restore -> backup.md; café -> café.md
hits=2,total=2,k=1 -> recall=1
add a misleading alias -> inspect changed hit ids
```

## Construye e inspecciona

Mantén las consultas etiquetadas fuera de los ejemplos de ajuste. Llama a la función de búsqueda real dentro de la evaluación en lugar de reconstruir un puntuador aparte.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py semantic-notes-search --stage 4 --path learning-artifacts/semantic-notes-search
```

Cuando aprueben las etapas acumulativas, ejecuta tu artefacto con la muestra original desde la raíz del repositorio:

```bash
python3 learning-artifacts/semantic-notes-search/cli.py projects/semantic-notes-search/examples/notes "release replicas" --aliases projects/semantic-notes-search/examples/aliases.json --out matches.json
```

Esta es una línea base léxica TF-IDF explicable con alias explícitos, no un modelo de embeddings entrenado. El título conserva la ruta del proyecto; cada coincidencia expone sus términos léxicos. El lector de carpetas acepta Markdown UTF-8 acotado y rechaza archivos de enlace simbólico.

## Investiga a continuación

¿Cuántas etiquetas nuevas recolectarías antes de afirmar que la recuperación mejoró para principiantes?
