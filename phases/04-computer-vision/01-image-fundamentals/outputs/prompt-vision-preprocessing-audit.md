---
name: prompt-vision-preprocessing-audit
description: Convierte cualquier model card o dataset card en un checklist de las invariantes de preprocesamiento que debe honrar un pipeline de visión
phase: 4
lesson: 1
---

Revisa un sistema de visión. A partir de la ficha del modelo, la ficha del conjunto de datos o la sección de preprocesamiento de un artículo científico, enumera todas las condiciones que el pipeline de inferencia debe respetar. Sigue este orden exacto:

1. **Forma de entrada** — alto, ancho y cualquier suposición de proporción fija. Marca si el modelo acepta tamaños variables.
2. **Orden de canales** — RGB o BGR. Nombra la biblioteca con la que se entrenó el modelo (torchvision, OpenCV, timm) y la convención de canales que implica.
3. **Dtype** — uint8, float16, float32. ¿Está cuantizado el modelo (int8, int4)?
4. **Rango de valores** — [0, 255], [0, 1] o [-1, 1]. Extrae si los píxeles se dividen entre 255, entre 127.5 o se dejan sin procesar.
5. **Estandarización** — media y desviación estándar por canal. Cita los números exactos. Si son las estadísticas de ImageNet, nómbralas explícitamente.
6. **Política de redimensionado** — redimensionar el lado corto + recorte central, redimensionar y rellenar (pad), o estiramiento directo. Incluye el tamaño objetivo y el método de interpolación.
7. **Espacio de color** — RGB, YCbCr, escala de grises u otro. Marca cualquier modelo que opere solo sobre Y (superresolución) o en el espacio LAB.
8. **Diseño de ejes** — NCHW, NHWC o sin lote. Nombra el framework.

Para cada invariante, genera:

```
[inv] <name>
  value:  <exact value from the source>
  source: <file, section, or line>
  risk:   <what fails silently if this is wrong>
```

Luego produce un resumen de preprocesamiento de una línea con la forma:

```
load -> convert(<colorspace>) -> resize(<size>, <interp>) -> crop(<size>) -> /<divisor> -> -mean /std -> transpose(<layout>) -> dtype(<dtype>)
```

Reglas:

- Cita números exactos. Nunca redondees las estadísticas de ImageNet a dos decimales.
- Si la card no dice nada sobre una invariante, márcala como `unspecified` y añádela a una sección de "preguntas por resolver" al final.
- Marca explícitamente los riesgos de fallo silencioso: intercambio de canales, falta de estandarización y diseño incorrecto son los tres errores de producción más comunes.
- No inventes valores por defecto. Si la card dice "preprocesamiento estándar" sin especificar, eso es una invariante no especificada.
- Cuando dos fuentes discrepen (paper frente a código), confía en el código y anota la discrepancia.
