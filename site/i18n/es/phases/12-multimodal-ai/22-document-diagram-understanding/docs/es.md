# Comprensión de documentos y diagramas

> Los documentos no son fotos. Un PDF, un artículo científico, una factura o un formulario manuscrito tiene layout, tablas, diagramas, notas al pie, encabezados y una estructura semántica que la comprensión simple de imágenes no puede capturar. El stack pre-VLM era un pipeline: Tesseract OCR + LayoutLMv3 + heurísticas de extracción de tablas. La ola VLM lo reemplazó con modelos OCR-free — Donut (2022), Nougat (2023), DocLLM (2023) — que emiten markup estructurado directamente. Para 2026 la frontera es simplemente "pasar la imagen de la página a Claude Opus 4.7 a 2576px nativos", y la salida de markup estructurado sale gratis. Esta lección recorre el arco de las tres eras de la IA de documentos.

**Tipo:** Construir
**Lenguajes:** Python (stdlib, esqueleto de parser de documentos consciente del layout), TypeScript
**Prerrequisitos:** Fase 12 · 05 (LLaVA), Fase 5 (NLP)
**Tiempo:** ~180 minutos

## Objetivos de aprendizaje

- Explicar las tres eras de la IA de documentos: OCR pipeline, OCR-free, VLM-native.
- Describir los tres flujos de entrada de LayoutLMv3: texto, layout (bbox) y parches de imagen, con enmascaramiento unificado.
- Comparar Donut (OCR-free, imagen → markup), Nougat (artículo científico → LaTeX), DocLLM (generativo consciente del layout), PaliGemma 2 (VLM-native).
- Elegir un modelo de documentos para una tarea nueva (facturas, artículos científicos, formularios manuscritos, recibos en chino).

## El problema

"Entender este PDF" es engañosamente difícil. La información está en:

- Contenido textual (90% de la señal).
- Layout (encabezados, notas al pie, barras laterales, formato a dos columnas).
- Tablas (filas, columnas, celdas combinadas).
- Figuras y diagramas.
- Anotaciones manuscritas.
- Fuentes y tipografía (título vs cuerpo).

El OCR crudo vuelca el texto y pierde el resto. Un sistema que trabaja con facturas necesita saber que "Total: $1,245" vino de la esquina inferior derecha, y no de una nota al pie.

## El concepto

### Era 1 — OCR pipeline (pre-2021)

El stack clásico:

1. PDF → imagen por página.
2. Tesseract (u OCR comercial) extrae el texto con bounding boxes por palabra.
3. El analizador de layout identifica bloques (encabezado, tabla, párrafo).
4. El reconocedor de estructura de tablas analiza las tablas.
5. Reglas de dominio + regex extraen los campos.

Funciona con texto impreso limpio. Falla con escritura a mano, escaneos inclinados, tablas complejas y escrituras no inglesas. Cada modo de fallo requiere una ruta de excepción personalizada.

### TrOCR (2021)

TrOCR (Li et al., arXiv:2109.10282) reemplazó el CNN-CTC clásico de Tesseract por un transformer encoder-decoder entrenado con imágenes de texto sintéticas + reales. Ventaja clara en texto manuscrito y multilingüe. Sigue siendo un pipeline (detector, luego TrOCR, luego layout), pero el paso de OCR mejoró dramáticamente.

### Era 2 — OCR-free (2022-2023)

Los primeros modelos OCR-free plantearon: saltarse la detección por completo y mapear los píxeles de la imagen directamente a salida estructurada.

Donut (Kim et al., arXiv:2111.15664):
- Transformer encoder-decoder; el encoder es Swin-B.
- La salida es JSON para comprensión de formularios, markdown para resúmenes, o cualquier esquema específico de la tarea.
- Sin OCR, sin layout, sin detección.

Nougat (Blecher et al., arXiv:2308.13418):
- Entrenado específicamente con artículos científicos.
- La salida es LaTeX / markdown.
- Maneja ecuaciones, layout a múltiples columnas y figuras.
- El modelo que llaman todos los parsers de arXiv.

Son especialistas, no generalistas. Donut falla con un artículo científico; Nougat falla con una factura.

### LayoutLMv3 (2022)

Un camino distinto. LayoutLMv3 (Huang et al., arXiv:2204.08387) conserva el OCR pero añade comprensión del layout:

- Tres flujos de entrada: tokens de texto del OCR, bounding boxes 2D por token y parches de imagen.
- Objetivo de entrenamiento con enmascaramiento sobre las tres modalidades (texto enmascarado, parches enmascarados, layout enmascarado).
- Downstream: clasificación, extracción de entidades, QA sobre tablas.

LayoutLMv3 es el punto más alto de la comprensión de documentos basada en OCR. Fuerte en formularios y facturas. Requiere OCR upstream. La mejor precisión pre-VLM en benchmarks estandarizados de documentos.

### DocLLM (2023)

DocLLM (Wang et al., arXiv:2401.00908, enviado el 31 de diciembre de 2023, por lo que el ID lleva el prefijo de enero de 2024) es el hermano generativo de LayoutLM. Genera respuestas de forma libre condicionadas a tokens de layout. Mejor para QA sobre documentos; todavía depende de entrada OCR.

### Era 3 — VLM-native (2024+)

En 2024 los VLM se volvieron lo bastante buenos para reemplazar el pipeline por completo. Pasa la imagen de la página completa a alta resolución a un VLM, haz la pregunta, obtén una respuesta.

- El AnyRes con tiles de 336 de LLaVA-NeXT funciona para documentos pequeños.
- La resolución dinámica de Qwen2.5-VL maneja de forma nativa 2048+ píxeles.
- Claude Opus 4.7 soporta documentos de 2576px.
- PaliGemma 2 (diciembre de 2024) se entrena específicamente para documentos + escritura a mano.

La brecha entre VLM-native y OCR pipeline se cerró rápidamente. Para 2026, VLM-native gana en:

- Texto en escena (manuscrito + impreso, escrituras mixtas).
- Tablas complejas con celdas combinadas.
- Ecuaciones matemáticas dentro del texto.
- Figuras con anotaciones de texto.

Los pipelines OCR siguen ganando en:

- Cargas de trabajo de escaneo puro a escala masiva donde importa la latencia por página.
- Fiabilidad del pipeline (fallos deterministas vs alucinaciones de VLM).
- Entornos regulados que exigen una salida OCR auditable.

### La frontera Claude 4.7 / GPT-5

Con entrada nativa de 2576 píxeles, los VLM de frontera hacen comprensión de documentos con precisión casi humana. Los números de benchmarks de principios de 2026:

- DocVQA: Claude 4.7 ~95.1, PaliGemma 2 ~88.4, Nougat ~77.3, LayoutLMv3 en pipeline ~83.
- ChartQA: Claude 4.7 ~92.2, GPT-4V ~78.
- VisualMRC: Claude 4.7 ~94.

La brecha de los modelos cerrados se debe sobre todo a resolución y a la escala del LLM base. Los modelos abiertos de 7B están unos puntos por detrás, pero van alcanzando.

### Ecuaciones matemáticas y salida LaTeX

Los artículos científicos necesitan salida LaTeX exacta para las ecuaciones. Nougat fue entrenado para esto. Los VLM entrenados con objetivos LaTeX (Qwen2.5-VL-Math, derivados de Nougat) producen LaTeX utilizable. Sin entrenamiento explícito en LaTeX, los VLM producen transcripciones legibles pero imprecisas.

Para pipelines de artículos científicos en 2026: encadena Nougat sobre el PDF y luego un VLM en las páginas complicadas.

### Escritura a mano

Sigue siendo la subtarea más difícil. El mixto impreso + manuscrito (notas médicas, formularios rellenados) es donde los pipelines OCR aún superan a los VLM en costo. Los VLM en manuscrito puro están mejorando (Claude 4.7, PaliGemma 2).

### Receta para 2026

Para un proyecto nuevo de IA de documentos:

- Facturas puramente impresas a escala: LayoutLMv3 + reglas, eficiente en costo.
- Documentos mixtos (científico + manuscrito + formularios): VLM-native (PaliGemma 2 o Qwen2.5-VL).
- Ingesta completa de arXiv: Nougat para matemáticas, VLM para figuras.
- Regulatorio: pipeline OCR + validador VLM para verificación cruzada.

```figure
mm-doc-layout
```

## Úsalo

`code/main.py`:

- Un tokenizador de juguete consciente del layout: a partir de pares (text, bbox), produce la entrada al estilo LayoutLMv3.
- Un generador de esquemas de tarea al estilo Donut: plantilla JSON para formularios.
- Una comparación de presupuestos de tokens por página entre pipeline OCR, Donut, Nougat y VLM-native.

## Lánzalo

Esta lección produce `outputs/skill-document-ai-stack-picker.md`. Dado un proyecto de IA de documentos (dominio, escala, calidad, regulación), elige entre pipeline OCR, especialista OCR-free y VLM-native.

## Ejercicios

1. Tu proyecto procesa 10M de facturas al día. ¿Qué stack minimiza el costo por página sin perder precisión?

2. ¿Por qué LayoutLMv3 supera a los VLM basados únicamente en CLIP en QA sobre formularios pero rinde peor en texto en escena? ¿Qué sacrifica el flujo de bbox?

3. Nougat genera LaTeX. Propón un caso de prueba donde la salida VLM-native supere a Nougat en fidelidad de LaTeX, y un caso donde gane Nougat.

4. Lee el artículo de PaliGemma 2 (Google, 2024). ¿Cuál fue la adición clave de datos de entrenamiento que elevó la precisión en documentos frente a PaliGemma 1?

5. Diseña un híbrido seguro a nivel regulatorio: pipeline OCR como primario, VLM como verificación cruzada secundaria. ¿Cómo resuelves los desacuerdos?

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|------------------------|
| OCR pipeline | "estilo Tesseract" | Stack por etapas: detectar -> OCR -> layout -> reglas; determinista, frágil |
| OCR-free | "estilo Donut" | Transformer de imagen a salida que se salta el OCR explícito; modelo único |
| Layout-aware | "LayoutLM" | La entrada incluye coordenadas bbox por token; enmascaramiento unificado entre modalidades |
| VLM-native | "VLM de frontera" | Se pasa la imagen de la página directamente al VLM de Claude/GPT/Qwen a alta resolución; sin pipeline |
| DocVQA | "benchmark de documentos" | Estándar de VQA para documentos; la puntuación más citada |
| Salida de markup | "LaTeX / MD" | Formato de salida estructurado en lugar de texto de forma libre; habilita automatización downstream |

## Lecturas adicionales

- [Li et al. — TrOCR (arXiv:2109.10282)](https://arxiv.org/abs/2109.10282)
- [Blecher et al. — Nougat (arXiv:2308.13418)](https://arxiv.org/abs/2308.13418)
- [Huang et al. — LayoutLMv3 (arXiv:2204.08387)](https://arxiv.org/abs/2204.08387)
- [Kim et al. — Donut (arXiv:2111.15664)](https://arxiv.org/abs/2111.15664)
- [Wang et al. — DocLLM (arXiv:2401.00908)](https://arxiv.org/abs/2401.00908)