# Biblioteca de evidencia visual

Encuentra texto dentro de capturas y diagramas con evidencia de coordenadas inspeccionable.

Construyes una galería de evidencia HTML autónoma con rectángulos resaltados y evidence.json para reutilizar. Entradas: un manifiesto JSON que nombra activos locales SVG, PNG o JPEG, sus dimensiones declaradas y rectángulos de texto suministrados explícitamente.

## Antes de empezar

Python 3.10 o posterior. El núcleo requerido usa la biblioteca estándar y se ejecuta sin conexión. Python hace explícitos la validación de archivos, la búsqueda de tokens Unicode, las cargas HTTP y el análisis SVG sin un framework de OCR.

- Trabaja con diccionarios y listas anidados de Python.
- Entiende las coordenadas x/y y el ancho/alto en píxeles de la imagen.
- Entiende la diferencia entre las etiquetas suministradas y la evidencia observada de forma independiente.

## Constrúyelo

```bash
python3 scripts/project_test.py visual-evidence-library --init my-visual-evidence-library
python3 scripts/project_test.py visual-evidence-library --stage 1 --path my-visual-evidence-library
python3 scripts/project_test.py visual-evidence-library --all --solution --strict
```

El primer comando crea un espacio de trabajo incompleto a propósito. Las etapas posteriores extienden el mismo archivo fuente; sus pruebas incluyen entradas reservadas nuevas. Las aprobaciones de la solución de referencia verifican los ejemplos y no otorgan un certificado de aprendiz.

## Úsalo

```bash
cd projects/visual-evidence-library/solution
python3 main.py --manifest ./fixtures/manifest.json --query "return dry seeds" --out ./visual-output
```

Abre localmente el index.html resultante. Copia el HTML y el JSON a tu propio flujo de trabajo, o importa las funciones nombradas desde main. La demostración incluida ejecuta la misma implementación sobre fixtures originales:

```bash
python3 demo.py
```

## Etapas

1. [Valida las rutas de imagen y los rectángulos de texto](stages/01-validate-evidence/docs/en.md)
2. [Ordena las coincidencias y conserva el rectángulo](stages/02-search-text-regions/docs/en.md)
3. [Mantén las propuestas de extracción separadas de las etiquetas](stages/03-review-vision-proposals/docs/en.md)
4. [Exporta evidencia que puedas señalar](stages/04-export-the-gallery/docs/en.md)

## Qué establece el resultado

El núcleo sin conexión indexa metadatos de OCR suministrados; no lee píxeles ni realiza OCR. Los letreros SVG y los metadatos incluidos se crearon para este proyecto. La cobertura de la consulta es solapamiento léxico, no confianza en que la imagen diga algo. Las dimensiones y el texto suministrado siguen siendo afirmaciones humanas.

Opcional: python3 main.py --vision-image YOUR_IMAGE.png --provider-url http://127.0.0.1:1234/v1/chat/completions --model YOUR_VISION_MODEL --width 600 --height 320 --out ./proposals. VISION_API_KEY suministra la autenticación si hace falta. El adaptador sube el PNG/JPEG seleccionado y escribe regiones sin revisar. Comprueba la imagen real, el texto y las coordenadas, y después define explícitamente reviewed=true antes de añadir regiones propuestas por el modelo a un manifiesto.

Las pruebas de proveedor usan respuestas controladas o HTTP de loopback. Verifican los contratos de solicitud y respuesta, no la calidad de un modelo ni la disponibilidad de un servicio en vivo. Ninguna conexión de cuenta, mensaje saliente, tarea recurrente ni despliegue en la nube se configura en este proyecto.

## Hazlo tuyo

Sustituye los fixtures creados para este proyecto por una exportación pequeña de tu flujo de trabajo y escribe el resultado esperado antes de ejecutarlo. Conserva un segundo conjunto de ejemplos para la evaluación. Una demostración útil de antes y después debe mostrar la entrada, la evidencia intermedia inspeccionable y la salida portable; no debe sustituir un resultado medido por una afirmación de popularidad.

## Referencia principal

[Documentación oficial de la API](https://docs.python.org/3/library/xml.etree.elementtree.html). Todo el código del proyecto, la prosa de la lección y los fixtures son originales.
