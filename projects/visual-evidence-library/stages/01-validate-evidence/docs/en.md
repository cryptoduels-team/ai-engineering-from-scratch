# Valida rutas de imagen y rectángulos de texto

> Conserva de dónde salió cada afirmación de texto antes de indexarla.

**Tipo:** Construcción  
**Lenguaje:** Python  
**Etapa:** 1 de 4  
**Tiempo:** Unas 2 horas

## Qué vas a construir

Un resultado de búsqueda solo puede ser tan fiable como su registro de evidencia. Un recurso tiene un ID, una ruta local, un ancho, un alto y regiones. Una región tiene su propio ID, texto, un rectángulo [x,y,width,height] y un origen. El manifiesto es un conjunto de afirmaciones aportadas por una persona o revisadas tras una extracción de modelo.

```figure
pj-visual-evidence-library-1
```

## Recorre un ejemplo

Para un cartel de 600 por 320, [45,130,510,45] termina en x=555 e y=175, así que está dentro de la imagen. [590,130,30,45] cruza el borde derecho y debe fallar. Un ancho negativo no es una forma de expresar una caja reflejada.

Antes de programar, anota los campos devueltos para ese ejemplo y una entrada que deba fallar. Guarda el resultado esperado junto a tu implementación para poder distinguir un cambio de contrato de un error.

## Implementa el contrato

- `validate_manifest(manifest: dict, root: Path) -> list[dict]`

Exige ID de recurso únicos e ID de región únicos dentro de cada recurso. Las dimensiones son enteros de 1 a 20000. Los rectángulos contienen cuatro números finitos no booleanos, con ancho y alto positivos y ningún borde fuera de la imagen. Resuelve cada ruta bajo root, incluidos los enlaces simbólicos. Exige una imagen existente admitida de no más de 5 MB. Las regiones propuestas por un modelo requieren reviewed=True antes de indexarse.

Conserva el funcionamiento de las etapas anteriores. Implementa estas funciones en tu espacio de trabajo de aprendizaje y deja la solución de referencia cerrada mientras recorres el ejemplo.

## Pistas y casos de fallo

Resuelve la ruta raíz y la ruta candidata antes de comprobar la contención. Compara x+w e y+h con los límites declarados. Rechaza bool de forma explícita aunque Python lo trate como un entero. Conserva la ruta resuelta como campo interno, no como dato portable del informe.

## Ejecuta la etapa

Inicializa una vez desde la raíz del repositorio y luego ejecuta las pruebas acumulativas:

```bash
python3 scripts/project_test.py visual-evidence-library --init my-visual-evidence-library
python3 scripts/project_test.py visual-evidence-library --stage 1 --path my-visual-evidence-library
```

El esqueleto lanza deliberadamente un error de implementación. Una inicialización posterior conserva tu código en lugar de reemplazarlo. Un resultado correcto exige ejecutar todas las pruebas seleccionadas; una prueba omitida no es evidencia de finalización.

## Comprueba tu razonamiento

¿Qué comprobaciones establecen la validez estructural y qué afirmaciones siguen exigiendo mirar la imagen real? ¿Por qué una geometría válida no demuestra que el texto sea correcto?

## Integra el resultado en el artefacto final

Una galería de evidencia HTML autónoma con rectángulos resaltados y evidence.json para reutilizar. El núcleo sin conexión indexa los metadatos OCR suministrados; no lee píxeles ni hace OCR. Los carteles SVG y sus metadatos incluidos se escribieron para este proyecto. La cobertura de la consulta es solapamiento léxico, no confianza en que la imagen diga algo. Las dimensiones y el texto suministrado siguen siendo afirmaciones humanas.

Cuando termines el proyecto, prueba con tus propias entradas:

```bash
cd my-visual-evidence-library
python3 main.py --manifest ./fixtures/manifest.json --query "return dry seeds" --out ./visual-output
```

Añade un lector de dimensiones para un solo formato de imagen y compara las dimensiones reales con la declaración. No reemplaces la etiqueta de procedencia del texto suministrado.

## Referencia principal

[Documentación oficial de la API](https://docs.python.org/3/library/xml.etree.elementtree.html). La implementación, los ejemplos y los fixtures son originales. La referencia explica la API subyacente; las políticas específicas del proyecto se enuncian arriba.
