# Ordena los fragmentos por palabras clave y explica cada puntuación

La etapa 2 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

La frecuencia de término se satura mediante un logaritmo y la frecuencia de documento reduce el peso de las palabras comunes. Devuelve el contrato del fragmento completo junto con su puntuación, no solo el texto, porque la siguiente etapa necesita los desplazamientos en la fuente. Esta línea base léxica no verá los sinónimos; mídelo antes de añadir un servicio de embeddings.

## Resuelve un caso concreto

Una consulta sobre la caché debe situar la política de caché por encima del documento sobre el plazo de la petición. Repetir cache eleva la frecuencia de término de forma logarítmica; un término que aparece en muchos fragmentos contribuye menos que uno raro.

```figure
pj-doc-qa-with-citations-2
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la evidencia de completitud.

## Implementa el contrato

Implementa `retrieval.py`: `retrieve`. Este artefacto es la etapa 2 de Document QA With Citations y LangChain. Consume entradas explícitas y devuelve un resultado inspeccionable que la siguiente etapa puede usar.

Usa el [contrato de la API pública](../../../API.md) y las firmas del esqueleto tipado. Devuelve los valores desde las funciones centrales y deja que el controlador provisto se encargue de la entrada de archivos, del análisis de argumentos y de la presentación.

Tokeniza ambos lados y normaliza mayúsculas y minúsculas de forma consistente. Solo las puntuaciones positivas entran en el resultado; una consulta desconocida debe devolver una lista de candidatos vacía para que la etapa 3 pueda abstenerse.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py doc-qa-with-citations --init learning-artifacts/doc-qa-with-citations`. Después evalúa de forma acumulativa:

```bash
python3 scripts/project_test.py doc-qa-with-citations --stage 2 --path learning-artifacts/doc-qa-with-citations --strict
```

Un espacio de trabajo recién inicializado debe fallar hasta que implementes el contrato. Cuando hayas completado todas las etapas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/doc-qa-with-citations
python3 cli.py samples/docs "When does cache expire?" --output answer.json --html answer.html
```

## Investiga en qué condiciones falla

Añade un documento con muchas repeticiones de una palabra irrelevante. Confirma que su longitud por sí sola no lo hace relevante.




## Referencias

[Referencia 1](https://docs.langchain.com/oss/python/integrations/splitters/recursive_text_splitter)
