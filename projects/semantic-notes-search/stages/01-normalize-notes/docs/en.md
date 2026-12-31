# Normaliza las notas sin perder identidad

**Etapa 1 de 4.** Python. Planifica unas 2 horas.

Un índice de búsqueda es un contrato entre la nota que escribiste y la consulta que escribirás más tarde. Tokeniza palabras Unicode con plegado de mayúsculas, pero conserva cada id de documento original. Los términos repetidos llevan información de frecuencia; un conjunto la destruiría.

Usa un pequeño mapa explícito de sinónimos para mapear `deploy` y `release` al mismo término canónico. Esto demuestra una expansión semántica controlada. No es un modelo de embeddings y no puede inferir paráfrasis arbitrarias.

```figure
pj-semantic-notes-search-1
```

Referencia principal: [Referencia técnica principal](https://nlp.stanford.edu/IR-book/html/htmledition/the-vector-space-model-for-scoring-1.html).

## Caso Orchard resuelto

Antes de programar, repasa [Estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y [Gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md).

Los operadores de Orchard escriben café con codificaciones Unicode distintas. Aplica plegado de mayúsculas y normalización NFC tanto al texto como a las claves de alias para que las grafías equivalentes compartan tokens. Un alias es una sustitución léxica explícita.

```text
"CAFE\u0301" -> ["café"]
alias release -> deploy
"release café" -> ["deploy","café"]
```

## Construye e inspecciona

Normaliza antes de la expresión regular de palabras Unicode; de lo contrario, una marca combinante puede desaparecer. No expandas alias de forma recursiva hasta formar ciclos.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py semantic-notes-search --init learning-artifacts/semantic-notes-search
python3 scripts/project_test.py semantic-notes-search --stage 1 --path learning-artifacts/semantic-notes-search
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Investiga a continuación

¿Cuándo perjudicaría a la recuperación mapear `release` a `deploy` en lugar de ayudarla?
