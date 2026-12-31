# Mantén las propuestas de extracción separadas de las etiquetas

> Llama a un extremo de visión opcional y exige revisión antes de indexar.

**Tipo:** Construcción  
**Lenguaje:** Python  
**Etapa:** 3 de 4  
**Tiempo:** Unas 2 horas

## Qué vas a construir

Un modelo puede proponer texto visible y también clasificar una imagen como cartel o diagrama. Son salidas distintas. Una etiqueta de clasificación no tiene rectángulo de texto y nunca debe convertirse en evidencia OCR. Valida primero el transporte y el esquema, y luego exige que una persona inspeccione cada tramo de texto propuesto contra la imagen.

```figure
pj-visual-evidence-library-3
```

## Recorre un ejemplo

Un proveedor que devuelve regions=[{text: Return tools, bbox: [40,120,200,40]}] y labels=[notice] produce una región propuesta por el modelo con reviewed=False. La etiqueta notice permanece en classification_labels. Si un cuadro propuesto se sale de la imagen, rechaza la propuesta en lugar de recortarla hasta que parezca válida.

Antes de programar, anota los campos devueltos para ese ejemplo y una entrada que deba fallar. Guarda el resultado esperado junto a tu implementación para poder distinguir un cambio de contrato de un error.

## Implementa el contrato

- `validate_proposal(proposal: dict, width: int, height: int) -> dict`
- `request_vision(path, endpoint, model, width, height, api_key="") -> dict`

Devuelve regions, classification_labels, status=review-required y un aviso claro. Los ID de región se asignan de forma determinista. Rechaza regiones mal formadas, vacías o fuera de límites y etiquetas que no sean cadenas. El adaptador HTTP envía los bytes reales de la imagen en una URL de datos al extremo de chat-completions configurado, con un timeout y una comprobación del tamaño de la respuesta. Admite solo cargas PNG/JPEG con firmas coincidentes; los fixtures SVG siguen sin conexión.

Conserva el funcionamiento de las etapas anteriores. Implementa estas funciones en tu espacio de trabajo de aprendizaje y deja la solución de referencia cerrada mientras recorres el ejemplo.

## Pistas y casos de fallo

Haz explícita la URL del proveedor. En las pruebas, inspecciona la solicitud JSON y devuelve un sobre controlado con choices[0].message.content. Una prueba con mock o de cable local que pase demuestra la serialización y la validación, no que un modelo real lea el texto con exactitud.

## Ejecuta la etapa

Inicializa una vez desde la raíz del repositorio y luego ejecuta las pruebas acumulativas:

```bash
python3 scripts/project_test.py visual-evidence-library --init my-visual-evidence-library
python3 scripts/project_test.py visual-evidence-library --stage 3 --path my-visual-evidence-library
```

El esqueleto lanza deliberadamente un error de implementación. Una inicialización posterior conserva tu código en lugar de reemplazarlo. Un resultado correcto exige ejecutar todas las pruebas seleccionadas; una prueba omitida no es evidencia de finalización.

## Comprueba tu razonamiento

¿Qué queda sin verificar después de recibir JSON válido? ¿Por qué establecer reviewed=True representa una afirmación humana y no un umbral de confianza del modelo?

## Integra el resultado en el artefacto final

Una galería de evidencia HTML autónoma con rectángulos resaltados y evidence.json para reutilizar. El núcleo sin conexión indexa los metadatos OCR suministrados; no lee píxeles ni hace OCR. Los carteles SVG y sus metadatos incluidos se escribieron para este proyecto. La cobertura de la consulta es solapamiento léxico, no confianza en que la imagen diga algo. Las dimensiones y el texto suministrado siguen siendo afirmaciones humanas.

Cuando termines el proyecto, prueba con tus propias entradas:

```bash
cd my-visual-evidence-library
python3 main.py --manifest ./fixtures/manifest.json --query "return dry seeds" --out ./visual-output
```

Guarda el nombre del revisor y la hora de la revisión en un registro de revisión local aparte. Evalúa los errores de caracteres y el solapamiento de rectángulos contra un conjunto etiquetado a mano reservado.

## Referencia principal

[Documentación oficial de la API](https://docs.python.org/3/library/xml.etree.elementtree.html). La implementación, los ejemplos y los fixtures son originales. La referencia explica la API subyacente; las políticas específicas del proyecto se enuncian arriba.
