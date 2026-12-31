# Búsqueda semántica en notas

Búsqueda local de notas que explica cada coincidencia y muestra cuándo los alias ayudan o perjudican.

Los operadores de Orchard escriben café con codificaciones Unicode distintas. Aplica plegado de mayúsculas y normalización NFC tanto al texto como a las claves de alias para que las grafías equivalentes compartan tokens. Un alias es una sustitución léxica explícita.

## Empieza con un espacio de trabajo de aprendizaje

[Gestión de datos](../../phases/00-setup-and-tooling/09-data-management/docs/en.md), [Generación aumentada por recuperación](../../phases/11-llm-engineering/06-rag/docs/en.md). Base del lenguaje: [Estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html).

Usa Python 3.10+ y su biblioteca estándar. Se requiere POSIX donde el proyecto usa bloqueos de archivo o supervisión de grupos de procesos.

```bash
python3 scripts/project_test.py semantic-notes-search --init learning-artifacts/semantic-notes-search
python3 scripts/project_test.py semantic-notes-search --stage 1 --path learning-artifacts/semantic-notes-search
```

## Ruta de construcción

1. [Normaliza las notas sin perder identidad](stages/01-normalize-notes/docs/en.md)
2. [Pondera los términos por rareza en los documentos](stages/02-weight-the-index/docs/en.md)
3. [Ordena las consultas con una regla de desempate estable](stages/03-rank-queries/docs/en.md)
4. [Mide la recuperación antes de agregar embeddings](stages/04-measure-recall/docs/en.md)

## Ejecuta con tus propias entradas

Después de completar las etapas, estos comandos ejecutan el código de tu espacio de trabajo sobre los ejemplos originales de Orchard. Reemplaza las rutas de muestra por tus propios archivos.

```bash
python3 learning-artifacts/semantic-notes-search/cli.py projects/semantic-notes-search/examples/notes "release replicas" --aliases projects/semantic-notes-search/examples/aliases.json --out matches.json
```

Para inspeccionar primero la referencia completa, reemplaza `learning-artifacts/semantic-notes-search` por `projects/semantic-notes-search/solution` en el mismo comando. Los resultados JSON usan `schema_version: 1`; las rutas y los ejemplos de argumentos son explícitos para que otra herramienta pueda consumirlos.

## Límite de integración

Esta es una línea base léxica TF-IDF explicable con alias explícitos, no un modelo de embeddings entrenado. El título conserva la ruta del proyecto; cada coincidencia expone sus términos léxicos. El lector de carpetas acepta Markdown UTF-8 acotado y rechaza archivos de enlace simbólico.

```bash
python3 scripts/project_test.py semantic-notes-search --all --solution --strict
python3 scripts/project_test.py semantic-notes-search --all --path learning-artifacts/semantic-notes-search --strict
```

El primer comando comprueba la referencia. El segundo comprueba tu implementación. Los ejemplos y pruebas publicados son evidencia de regresión, no una certificación de producción ni un benchmark no visto.

## Referencias principales

- [Referencia del mecanismo y de la API](https://nlp.stanford.edu/IR-book/html/htmledition/the-vector-space-model-for-scoring-1.html)
