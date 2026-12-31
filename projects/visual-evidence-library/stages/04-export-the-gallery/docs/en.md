# Exporta evidencia que puedas señalar

> Renderiza una galería portable con superposiciones exactas de región y resultados JSON.

**Tipo:** Construcción  
**Lenguaje:** Python  
**Etapa:** 4 de 4  
**Tiempo:** Unas 2 horas

## Qué vas a construir

El informe final debe hacer que un resultado sea inspeccionable de un vistazo. Incrusta la imagen y dibuja un rectángulo encima. Convierte las coordenadas de píxeles en porcentajes para que la superposición siga alineada cuando la página sea más estrecha que la imagen de origen. Conserva la caja original en píxeles dentro del JSON para las herramientas posteriores.

```figure
pj-visual-evidence-library-4
```

## Recorre un ejemplo

El cartel de semillas mide 600 píxeles de ancho. Una caja que empieza en x=45 comienza en el 7,5 % del ancho mostrado de la imagen; un ancho de 510 pasa a ser el 85 %. Cambiar el tamaño del navegador cambia los píxeles mostrados pero conserva la misma región de la imagen.

Antes de programar, anota los campos devueltos para ese ejemplo y una entrada que deba fallar. Guarda el resultado esperado junto a tu implementación para poder distinguir un cambio de contrato de un error.

## Implementa el contrato

- `image_data(asset: dict) -> str`
- `export_library(assets, query: str, out: Path) -> dict`

Escribe index.html y evidence.json. Incluye la consulta, el método, las coincidencias y metadatos portables del recurso, excluyendo las rutas de sistema de archivos resueltas. Escapa todos los campos de texto. Incrusta los datos de la imagen para que el HTML pueda viajar solo. Para SVG, admite solo un subconjunto pequeño y documentado de formas y texto, y elimina los atributos no admitidos; rechaza elementos no admitidos como scripts o foreignObject. No renderices el texto extraído como HTML.

Conserva el funcionamiento de las etapas anteriores. Implementa estas funciones en tu espacio de trabajo de aprendizaje y deja la solución de referencia cerrada mientras recorres el ejemplo.

## Pistas y casos de fallo

Usa un contenedor posicionado alrededor de una imagen con width:100% y una superposición con posición absoluta. Compara left=x/width y top=y/height por separado. Una prueba debe decodificar el SVG incrustado y verificar que los atributos de manejo de eventos no están presentes.

## Ejecuta la etapa

Inicializa una vez desde la raíz del repositorio y luego ejecuta las pruebas acumulativas:

```bash
python3 scripts/project_test.py visual-evidence-library --init my-visual-evidence-library
python3 scripts/project_test.py visual-evidence-library --stage 4 --path my-visual-evidence-library
```

El esqueleto lanza deliberadamente un error de implementación. Una inicialización posterior conserva tu código en lugar de reemplazarlo. Un resultado correcto exige ejecutar todas las pruebas seleccionadas; una prueba omitida no es evidencia de finalización.

## Comprueba tu razonamiento

¿Qué información puede verificar quien lee el informe y qué sigue dependiendo del manifiesto de entrada? ¿Qué se rompe si un rectángulo usa coordenadas de pantalla en lugar de coordenadas de la imagen de origen?

## Integra el resultado en el artefacto final

Una galería de evidencia HTML autónoma con rectángulos resaltados y evidence.json para reutilizar. El núcleo sin conexión indexa los metadatos OCR suministrados; no lee píxeles ni hace OCR. Los carteles SVG y sus metadatos incluidos se escribieron para este proyecto. La cobertura de la consulta es solapamiento léxico, no confianza en que la imagen diga algo. Las dimensiones y el texto suministrado siguen siendo afirmaciones humanas.

Cuando termines el proyecto, prueba con tus propias entradas:

```bash
cd my-visual-evidence-library
python3 main.py --manifest ./fixtures/manifest.json --query "return dry seeds" --out ./visual-output
```

Añade un formulario de consulta que lea un índice incrustado en local. Mantén la extracción del modelo fuera del visor para que abrir un informe guardado nunca inicie una carga.

## Referencia principal

[Documentación oficial de la API](https://docs.python.org/3/library/xml.etree.elementtree.html). La implementación, los ejemplos y los fixtures son originales. La referencia explica la API subyacente; las políticas específicas del proyecto se enuncian arriba.
