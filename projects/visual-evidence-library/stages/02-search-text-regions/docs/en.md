# Ordena las coincidencias y conserva el rectángulo

> Busca en el texto de las regiones con cobertura léxica transparente de la consulta.

**Tipo:** Construcción  
**Lenguaje:** Python  
**Etapa:** 2 de 4  
**Tiempo:** Unas 2 horas

## Qué vas a construir

Indexa el texto de cada región por separado. Una consulta puede coincidir con varias imágenes o con varias regiones dentro de una misma imagen. Conservar la identidad de la región evita que una coincidencia de título aparezca como si viniera del párrafo que está debajo. La puntuación cuenta los tokens de consulta únicos encontrados en esa única región.

```figure
pj-visual-evidence-library-2
```

## Recorre un ejemplo

La consulta return dry seeds tiene tres tokens únicos. Una región que diga Return dry seeds in paper envelopes coincide con los tres y puntúa 1. Otro cartel que diga Return tools to the blue shelf solo coincide con return y puntúa 1/3. La palabra seed no coincide automáticamente con seeds; esta es una línea base léxica visible.

Antes de programar, anota los campos devueltos para ese ejemplo y una entrada que deba fallar. Guarda el resultado esperado junto a tu implementación para poder distinguir un cambio de contrato de un error.

## Implementa el contrato

- `terms(text: str) -> set[str]`
- `search(assets, query: str, limit: int = 20) -> list[dict]`

Normaliza el texto Unicode sin distinguir mayúsculas y tokeniza los caracteres de palabra. Las consultas vacías no devuelven coincidencias. Limit debe ser un entero de 1 a 100. Devuelve asset_id, region_id, el texto original, bbox, matched_terms, score y origin. Ordena por puntuación descendente y luego por ID de recurso y ID de región. Las palabras repetidas de la consulta no aumentan el denominador.

Conserva el funcionamiento de las etapas anteriores. Implementa estas funciones en tu espacio de trabajo de aprendizaje y deja la solución de referencia cerrada mientras recorres el ejemplo.

## Pistas y casos de fallo

Usa conjuntos para la cobertura pero conserva el texto original para mostrarlo. Prueba una palabra con acento y un empate de puntuación. Deja las puntuaciones como números en JSON y formatea los porcentajes solo en la vista.

## Ejecuta la etapa

Inicializa una vez desde la raíz del repositorio y luego ejecuta las pruebas acumulativas:

```bash
python3 scripts/project_test.py visual-evidence-library --init my-visual-evidence-library
python3 scripts/project_test.py visual-evidence-library --stage 2 --path my-visual-evidence-library
```

El esqueleto lanza deliberadamente un error de implementación. Una inicialización posterior conserva tu código en lugar de reemplazarlo. Un resultado correcto exige ejecutar todas las pruebas seleccionadas; una prueba omitida no es evidencia de finalización.

## Comprueba tu razonamiento

¿Por qué una puntuación de consulta del 100 % no es evidencia de que una región contenga la respuesta a una pregunta? ¿Cómo cambiaría el contrato el emparejamiento por frase?

## Integra el resultado en el artefacto final

Una galería de evidencia HTML autónoma con rectángulos resaltados y evidence.json para reutilizar. El núcleo sin conexión indexa los metadatos OCR suministrados; no lee píxeles ni hace OCR. Los carteles SVG y sus metadatos incluidos se escribieron para este proyecto. La cobertura de la consulta es solapamiento léxico, no confianza en que la imagen diga algo. Las dimensiones y el texto suministrado siguen siendo afirmaciones humanas.

Cuando termines el proyecto, prueba con tus propias entradas:

```bash
cd my-visual-evidence-library
python3 main.py --manifest ./fixtures/manifest.json --query "return dry seeds" --out ./visual-output
```

Añade una tabla de sinónimos opcional aparte y mide la precisión en consultas etiquetadas a mano. Muestra los términos expandidos para que un usuario pueda explicar las coincidencias inesperadas.

## Referencia principal

[Documentación oficial de la API](https://docs.python.org/3/library/xml.etree.elementtree.html). La implementación, los ejemplos y los fixtures son originales. La referencia explica la API subyacente; las políticas específicas del proyecto se enuncian arriba.
