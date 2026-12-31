---
id: qformer-or-mlp
title: Query bridge or MLP for the connector
card: multimodal
kind: tradeoff
level: 2
roles: [applied-ai-engineer, inference-engineer]
rounds: [system-design, ml-depth]
tags: [q-former, mlp-projector, token-budget, connector]
minutes: 12
lessons: [phases/12-multimodal-ai/03-blip2-qformer-bridge, phases/12-multimodal-ai/05-llava-visual-instruction-tuning, phases/12-multimodal-ai/07-open-weight-vlm-recipes]
manuals: []
practice: []
cheatsheet: [vlm-architectures, vlm-model-families]
related: [multimodal/image-tokens-per-image]
updated: 2026-11-03
---

Estás eligiendo el bridge entre un vision encoder congelado y un language model que se queda congelado, para un producto nuevo. Un arquitecto quiere un transformer basado en consultas que comprima cada imagen a un conjunto fijo de tokens. Otro quiere un MLP simple que pase cada parche. ¿Cómo decides?

## Respuesta corta

Decide por el presupuesto de tokens, no por la calidad en abstracto. A un número fijo de tokens visuales, los estudios de ablación encuentran la arquitectura del connector un empate, dentro de cerca de un punto entre un MLP sobre parches con mean-pooling, un query bridge y un resampler; un MLP de parches completos gasta más tokens, así que se sitúa en otro presupuesto. El query bridge limita una imagen a 32 tokens sea cual sea su resolución y cuesta 188M de parámetros más un preentrenamiento de dos etapas propio; el MLP emite cada parche, 576 para una imagen de 336 píxeles, con unos 22M de parámetros y una sola pérdida de language-modeling. Elige el bridge que comprime cuando el context aprieta, como con video largo o muchas imágenes; elige el MLP cuando importen la calidad por token y la simplicidad, y el context sea lo bastante largo.

## Respuesta completa

### Los dos bridges

| | Query bridge | MLP |
|---|---|---|
| Tokens visuales por imagen | 32, fijos | 576 a 336 píxeles, unos 2880 con tiling |
| Parámetros entrenables, language model congelado | 188M | unos 22M |
| Preentrenamiento | una etapa de representación con pérdidas contrastiva, de matching y de generación, luego una etapa generativa | la pérdida de language-modeling de principio a fin |
| Cambiar el language model | reentrena el bridge | reentrena una cabeza pequeña |
| Muchas imágenes y video | incómodo, pero barato en tokens | concatenación natural, caro en tokens |

### Qué dicen las ablaciones

Varios estudios controlados llegaron a un resultado. A un conteo de tokens visuales fijo, el connector explica cerca del 5 por ciento de la varianza en las puntuaciones de benchmark, el conteo de tokens por imagen cerca del 60 por ciento, y el codificador cerca del 20. Un MLP sobre parches agrupados cae dentro de 1 punto de un bridge de 32 queries al mismo presupuesto. Así que la cuestión es cuántos tokens puedes pagar, y qué encoder usas.

### Por qué el campo se dividió

El bridge que comprime gana donde aprieta el presupuesto de tokens: video largo, muchas imágenes en un prompt, contexts pequeños. El MLP ganó el caso de imagen única una vez que los contexts crecieron a 32k y más, porque cada parche permanece visible para el language model y la receta no tiene pérdidas de etapa uno que afinar. Presupuestos de tokens de las ablaciones: 64 por imagen son demasiado pocos para leer texto, 576 a 1024 es el punto óptimo para la mayoría de tareas, y 2048 y más solo rinden para documentos y gráficas.

### Costos ocultos del query bridge

Sus queries aprenden una representación intermedia que el language model debe decodificar después, así que la información se pierde en el cuello de botella. Cambia el language model o el codificador, y lo reentrenas. Una variante instruction-aware alimenta la instrucción en las consultas para que puedan especializarse por pregunta, lo que recupera parte de la pérdida.

### Una regla de decisión

1. Cuenta los tokens por imagen a tu resolución y multiplica por las imágenes por prompt.
2. Si cabe en el context con espacio para texto, usa el MLP y gasta el esfuerzo en el codificador y los datos.
3. Si no cabe, usa un bridge que comprima, y acepta el costo de reentrenamiento cuando cambien las partes.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué el query bridge necesita una etapa de preentrenamiento propia? Esperado: sus queries arrancan aleatorios y deben aprender a extraer contenido relevante para el texto de los parches antes de que el language model pueda usarlos; el MLP arranca de parches que ya llevan la imagen.
- **Nivel 2:** ¿Qué hacen las tres pérdidas de etapa uno? Esperado: alineación contrastiva de queries agrupadas con texto, un clasificador de matching con negativos difíciles, y generación de texto anclada a imagen que fuerza a las consultas a codificar lo que el texto necesita.
- **Nivel 3:** Un equipo eligió el MLP y ahora sirve videos de diez minutos. ¿En qué chocan primero? Esperado: en el context; tokens por frame por frames excede cualquier ventana, así que necesitan muestreo intenso de frames o un bridge que comprima después de todo.
- **Nivel 3:** Si el connector apenas importa, ¿de dónde viene la calidad? Esperado: del codificador, el conteo de tokens, el mix de datos y el schedule de resolución; la descomposición de la lección de recetas sitúa el connector al final.

## Respuestas incorrectas

- "El query bridge es más avanzado, así que da mejores respuestas." Al mismo conteo de tokens los dos están dentro de cerca de un punto; su ventaja es la compresión, no la calidad.
- "El MLP es siempre mejor porque conserva cada parche." Conservar cada parche cuesta tokens; con muchas imágenes o video el context se agota antes de que la calidad importe.
- "Elige el bridge primero y el encoder después." El codificador y el conteo de tokens explican la mayor parte de la varianza; el bridge es la última perilla que se gira.

## Enseñado en

La [lección de BLIP-2](../../../phases/12-multimodal-ai/03-blip2-qformer-bridge/) explica el query bridge y su entrenamiento de dos etapas, la [lección de LLaVA](../../../phases/12-multimodal-ai/05-llava-visual-instruction-tuning/) tabula los dos bridges, y la [lección de recetas](../../../phases/12-multimodal-ai/07-open-weight-vlm-recipes/) da los resultados de ablación.