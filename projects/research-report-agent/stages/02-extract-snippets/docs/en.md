# Extrae fragmentos que puedas citar

> Una cita que apunta a un documento entero no demuestra nada. Apunta a la oración exacta.

**Tipo:** Construcción
**Lenguajes:** Python
**Etapa:** 2 de 7 (starter)
**Tiempo:** ~2 horas

## Qué vas a construir

`report_agent/snippets.py`:

- `split_sentences(text)` devuelve rangos `(start, end)` para cada oración.
- `score_sentence(sentence, query_tokens, idf)` puntúa una oración frente a una consulta.
- `extract_snippets(query, index, ...)` devuelve los mejores objetos `Snippet` de los documentos principales.

Un `Snippet` contiene `id`, `doc_id`, `start`, `end`, `text` y `score`, y siempre cumple:

```python
document.text[snippet.start:snippet.end] == snippet.text
```

## Por qué importa

Una cita tiene dos propiedades distintas: su marcador resuelve a una fuente y esa fuente respalda la afirmación. Un enlace válido puede seguir apuntando a una oración que dice otra cosa. Los rangos de evidencia exactos hacen que esta distinción sea comprobable.

No puedes verificar una afirmación contra una página web entera de forma barata, y un lector tampoco. Los desplazamientos hacen que cada cita se pueda comprobar en una sola consulta: abre el documento, corta `[start:end]`, lee la oración. El crítico de la etapa 5 y las notas al pie de la etapa 6 dependen de esto.

## Rangos de oración

Divide en `.`, `!` o `?` cuando el siguiente carácter tras un espacio en blanco inicia una oración nueva, o al final del texto. En este corpus importan dos detalles:

```text
The socket is at /var/run/container.sock. Any process can write.
                            ^ not a boundary      ^ boundary
It is slower. user-space kernel is still useful.
             ^ boundary, even though user-space kernel starts lowercase
```

Mantén los rangos sin espacio en blanco alrededor, para que `text[start:end]` esté limpio.

## Puntuación de oraciones

Reutiliza la tabla IDF de la etapa 1:

```python
score = sum(idf[t] for t in set(query_tokens) if t in tokenize(sentence))
```

Después aplica dos reglas que hacen que los fragmentos se lean solos:

| Regla | Porqué |
|---|---|
| Las oraciones con menos de `min_words` (6) palabras puntúan 0 | "The tradeoff is overhead." no dice nada fuera de contexto |
| Reduce a la mitad la puntuación si la oración empieza con It, This, These, They y similares | "It uses a limited set of calls" no dice qué es "it" |

Los sistemas reales resuelven el segundo problema con descontextualización: reescribir la oración para que se sostenga sola. La penalización es la versión barata.

```figure
pj-rra-snippet-offsets
```

## Sigue el mecanismo

Los desplazamientos son posiciones dentro del cuerpo del documento ya recortado, no del archivo markdown completo. Nunca llames a `.strip()` sobre una oración elegida sin ajustar su inicio y su fin. Si la fuente cambia, un desplazamiento antiguo puede seguir resolviendo a texto pero ya no a la misma afirmación; la etapa 6 vuelve a comprobar esa igualdad.

## Tu tarea

```python
def split_sentences(text: str) -> list[tuple[int, int]]: ...
def score_sentence(sentence, query_tokens, idf, min_words=6) -> float: ...
def extract_snippets(query, index, k_docs=4, per_doc=3, start_id=1,
                     min_score=0.0, doc_ids=None) -> list[Snippet]: ...
```

`extract_snippets` busca en los `k_docs` documentos principales (o solo en `doc_ids` cuando se indica), conserva hasta `per_doc` oraciones por documento, ordena todos los candidatos por puntuación y los numera `S{start_id}`, `S{start_id + 1}` y así sucesivamente.

## Ejecuta las pruebas

```bash
python3 scripts/project_test.py research-report-agent --stage 2 --path my-report-agent
```

Las etapas son acumulativas, así que la etapa 1 debe seguir pasando.

## Resultado esperado

La etapa 2 supera 11 pruebas de Python y todas las etapas anteriores siguen pasando. Cada fragmento devuelto reproduce su porción de origen exactamente, incluido el texto posterior a una ruta de socket con puntos. Las pruebas también cubren inicios de oración en minúscula, ids secuenciales y límites por documento.

## Comprueba tu razonamiento

1. ¿Por qué guardar desplazamientos en lugar de solo el texto de la oración?
2. ¿Qué oración en `04-user-space-kernel.md` pierde la mitad de su puntuación, y perdería algo el lector si se eliminara?
3. ¿Qué se rompe si tu divisor trata `container.sock.` como dos oraciones?

## Para ir más lejos

- Devuelve una ventana de la oración vecina como contexto, citando igualmente el rango exacto.
- Sustituye la penalización por pronombres por un modelo pequeño que reescriba la oración para que se sostenga sola, y guarda ambas versiones.

## Caso resuelto de Orchard

Antes de programar, repasa las [estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html) y la [generación aumentada por recuperación](../../../../../phases/11-llm-engineering/06-rag/docs/en.md). Completa primero la [etapa 1](../../01-search-the-corpus/docs/en.md).

La oración de la política de Orchard es evidencia solo si su rango almacenado reproduce el texto exacto del documento. Los desplazamientos pertenecen al cuerpo normalizado del documento, no a la cabecera del archivo ni al HTML renderizado.

```text
source: "Old rule. New rule."
second span=[10,19)
source[10:19]="New rule."
```

## Construye y revisa el resultado

Encuentra los límites sobre la cadena original y recorta moviendo los desplazamientos. Nunca reescribas un fragmento después de calcular su rango.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py research-report-agent --stage 2 --path learning-artifacts/research-report-agent
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Qué le ocurre a un fragmento antiguo cuando se edita el texto de origen antes de su desplazamiento inicial?
