# Escribe solo a partir de evidencia

> Al escritor no se le permite saber nada. Solo puede ordenar lo que encontró la búsqueda.

**Tipo:** Construcción
**Lenguajes:** Python
**Etapa:** 4 de 7 (core)
**Tiempo:** ~2 horas

## Qué vas a construir

- `report_agent/citations.py`: leer marcadores de cita, dividir las oraciones del informe y validar que cada oración cita un fragmento que existe.
- `report_agent/writer.py`: reunir fragmentos para cada facet, escribir secciones a partir de ellos y renderizar markdown.

Una oración terminada tiene este aspecto:

```text
Each microVM runs its own guest kernel [S4].
```

## Por qué importa

El fallo más común en los informes generados es una oración fluida sin fuente, o una fuente adjunta a una oración que no respalda. El arreglo es estructural, no un mejor prompt: define un formato de cita y rechaza cualquier salida que lo incumpla. Los sistemas de informes sólidos imponen el anclaje en el código, por ejemplo obligando al escritor a trabajar solo con evidencia extraída y numerada. Los débiles piden amablemente al modelo y esperan que salga bien.

Esta etapa construye un escritor extractivo: cada oración es un fragmento, copiado, con su id. Es aburrido a propósito. Te da un informe correcto por construcción y un validador que conservarás cuando sustituyas el escritor por un modelo que redacte prosa real.

## El contrato de citas

| Regla | Ejemplo que falla |
|---|---|
| Cada oración termina con uno o más marcadores y luego un punto | `Containers share a kernel.` |
| Cada marcador nombra un fragmento conocido | `Containers share a kernel [S99].` |
| Los encabezados no son oraciones | `## Overview` se omite |

`validate_citations(markdown, snippet_ids)` devuelve una lista de `CitationError(sentence, reason)` con motivos `uncited` o `dangling:S99`. Una lista vacía significa válido.

Una división sutil: `user-space kernel` empieza en minúscula, así que "... workloads [S1]. user-space kernel is ..." debe dividirse igualmente después de `[S1].`. Trata un marcador de cierre seguido de punto como límite sin importar lo que venga después.

## Reunir fragmentos por facet

```python
top_docs = [doc_id for doc_id, _ in index.search(plan.question, k=k_docs)]
for facet in plan.facets:
    candidates = extract_snippets(plan.question + " " + facet.query(), index,
                                  per_doc=per_doc, doc_ids=top_docs)
    # Omite los fragmentos ya usados. Detente si la puntuación baja de relative_floor * la mejor puntuación.
    # Conserva per_facet por aspecto y vuelve a numerar las fuentes de todo el informe: S1, S2, ...
```

Buscar la pregunta completa una vez mantiene todas las secciones en el tema. El facet solo cambia qué oraciones ganan dentro de esos documentos. Renumerar entre facets hace que `S3` signifique una sola cosa en todo el informe.

```figure
pj-rra-cited-writer
```

## Sigue el mecanismo

La primera línea es una tabla de clave primaria. El escritor usa los ids como claves foráneas y el validador comprueba la integridad referencial. Deduplica por `(doc_id, start, end)` antes de asignar ids entre facets, porque los duplicados numerados por separado parecen evidencia independiente cuando no lo son.

## Tu tarea

```python
# citations.py
def cites_of(sentence) -> list[str]: ...
def strip_cites(sentence) -> str: ...
def report_sentences(markdown) -> list[str]: ...
def validate_citations(markdown, snippet_ids) -> list[CitationError]: ...

# writer.py
class CitedSentence:
    def render(self) -> str: ...
def gather_snippets(plan, index, k_docs=4, per_doc=4, per_facet=3, relative_floor=0.4) -> dict: ...
def write_report(plan, snippets_by_facet, max_sentences=3) -> Report: ...
def to_markdown(report) -> str: ...
```

## Ejecuta las pruebas

```bash
python3 scripts/project_test.py research-report-agent --stage 4 --path my-report-agent
```

Una prueba comprueba que el escritor no inventa nada: cada oración debe coincidir con el texto de su fragmento con los espacios en blanco colapsados.

## Resultado esperado

La etapa 4 supera 12 pruebas de Python y todas las etapas anteriores siguen pasando. Un informe extractivo limpio no produce errores de cita. Una oración sin marcador produce `uncited`; `[S99]` produce `dangling:S99`. Cada oración del informe coincide con su fragmento de origen tras normalizar los espacios en blanco.

## Comprueba tu razonamiento

1. ¿Por qué el validador vive en su propio módulo en lugar de dentro del escritor?
2. ¿Qué pierde un escritor extractivo frente a un modelo que parafrasea?
3. ¿Cómo dejarías que un modelo reescriba oraciones sin romper el contrato?

## Para ir más lejos

- Añade un escritor respaldado por modelo que reciba solo los fragmentos numerados y deba devolver oraciones en el formato de cita. Ejecuta el validador sobre su salida y reintenta una vez si falla.
- Fusiona dos fragmentos que dicen lo mismo en una oración con dos marcadores, `[S2][S5]`.

## Caso resuelto de Orchard

Antes de programar, repasa las [estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y la [generación aumentada por recuperación](../../../../../phases/11-llm-engineering/06-rag/docs/en.md). Completa primero la [etapa 3](../../03-plan-the-research/docs/en.md).

Una oración del informe debe llevar ids de fragmento que existan en el libro de evidencia. El escritor selecciona evidencia para cada facet; no inventa una política nueva de 15 minutos cuando solo existe la fuente de 60 minutos.

```text
before corpus -> "tokens expire after 60 minutes" [S1]
after corpus -> "tokens expire after 15 minutes" [S1]
```

## Construye y revisa el resultado

Rastrea los ids de cita con sus rangos de origen, no solo con su número visible. Deduplica oraciones repetidas entre secciones sin perder evidencia.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py research-report-agent --stage 4 --path learning-artifacts/research-report-agent
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Por qué el mismo id visible S1 puede referirse a evidencia distinta en dos ejecuciones separadas?
