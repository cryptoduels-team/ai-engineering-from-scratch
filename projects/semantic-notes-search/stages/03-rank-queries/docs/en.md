# Ordena las consultas con una regla de desempate estable

**Etapa 3 de 4.** Python. Planifica unas 2 horas.

La similitud del coseno mide la dirección del vector, así que una nota larga no gana solo por repetir todas sus palabras. Ignora los términos de la consulta que nunca aparecieron en el corpus y después normaliza en el mismo espacio ponderado.

Ordena por puntuación descendente y luego por id de documento. Esta regla de desempate vuelve reproducibles las pruebas de regresión y las grabaciones de demostración. Devuelve solo coincidencias positivas; una lista vacía es más honesta que resultados sin relación con puntuación cero.

```figure
pj-semantic-notes-search-3
```

Referencia principal: [Referencia técnica principal](https://nlp.stanford.edu/IR-book/html/htmledition/the-vector-space-model-for-scoring-1.html).

## Caso Orchard resuelto

Antes de programar, repasa [Estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y [Gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md). Completa primero la [etapa 2](../../02-weight-the-index/docs/en.md).

La CLI devuelve rutas, vistas previas y tokens coincidentes para tu propia carpeta de Markdown. Los vectores de consulta y de nota usan el mismo mapa de alias y la misma tabla de IDF; los términos desconocidos no aportan peso.

```text
query=release replicas
alias release=deploy
matching note: release.md; matched terms: deploy
```

La nota provista contiene el singular `replica`, así que el plural `replicas` no coincide. Este tokenizador léxico no reduce palabras a su raíz. La figura editable empieza con una nota más corta que contiene la frase literal `deploy replicas`, así que su coincidencia de dos términos es una entrada distinta.

## Construye e inspecciona

Calcula el vector de la consulta con el IDF del índice y luego los productos punto contra los vectores de nota. Desempata las puntuaciones iguales por id de documento.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py semantic-notes-search --stage 3 --path learning-artifacts/semantic-notes-search
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Investiga a continuación

¿Qué significa un resultado vacío si la nota usa un sinónimo ausente del mapa de alias?
