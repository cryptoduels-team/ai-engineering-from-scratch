---
id: projector-alignment-take-home
title: Build and test a projection between two frozen models
card: multimodal
kind: take-home
level: 2
roles: [applied-ai-engineer]
rounds: [take-home, coding]
tags: [projector, cosine-loss, frozen-encoder, take-home]
minutes: 30
lessons: [phases/19-capstone-projects/60-projection-layer-modality-align, phases/19-capstone-projects/61-cross-attention-fusion, phases/12-multimodal-ai/05-llava-visual-instruction-tuning]
manuals: []
practice: [clip-contrastive-loss]
cheatsheet: [vlm-from-scratch]
related: [multimodal/train-only-the-projector]
updated: 2026-11-03
---

Take-home. Recibes un vision encoder congelado que emite 197 tokens de ancho 768 por imagen, y una tabla de embeddings de texto congelada de ancho 512. Construye el módulo más pequeño que deje a los dos hablar, entrena con muestras emparejadas, y envía tests que prueben que funciona. Describe el diseño, la pérdida, cómo la entrenas, y los tests.

## Respuesta corta

Agrupas los 197 tokens de imagen en un vector, lo pasas por un MLP de dos capas, de 768 a 1024 a 512 con un GELU en medio, y lo comparas con el embedding del caption con mean-pooling mediante una pérdida de alineación coseno, uno menos el coseno. Entrena solo el MLP, unos 1.3M de parámetros, con el codificador y la tabla congelados, durante unos cientos de pasos sobre unas pocas decenas de pares. Los tests: la shape de salida es igual al ancho del texto, las partes congeladas no tienen parámetros entrenables, la pérdida es cero en vectores idénticos y dos en vectores opuestos, un gradiente llega al projector tras un backward pass, y la pérdida del último paso es menor que la del primero.

## Respuesta completa

### Diseño

```text
image tokens (B, 197, 768) -> pool -> (B, 768)
MLP: Linear(768, 1024) -> GELU -> Linear(1024, 512) -> (B, 512)
caption ids -> frozen table -> mean over tokens -> (B, 512)
loss = 1 - cos(image_emb, text_emb)
```

Pooling: el primer token es la elección más simple; una media sobre los 196 tokens de parche es la alternativa, y el ejercicio las compara. Dos capas, porque un mapa lineal no puede doblar el espacio; el GELU da el único pliegue que alinea las dos bases.

### Parámetros

| Capa | Shape | Parámetros |
|---|---|---|
| primera lineal | 768 por 1024 | 768 por 1024, más 1024 |
| GELU | | 0 |
| segunda lineal | 1024 por 512 | 1024 por 512, más 512 |

Unos 1.3M en total, junto a un codificador de 86M. Las dos piezas grandes tienen `requires_grad=False` en cada parámetro.

### Bucle de entrenamiento

- Construye 32 pares sintéticos desde una semilla cuando no se permite un dataset, y recíclalos.
- Un optimizer solo sobre los parámetros del projector.
- Corre 200 pasos e imprime la pérdida cada 25 pasos. La ejecución del capstone cae de cerca de 1.07 a cerca de 0.80.
- Imprime el coseno final por par.

### Tests

1. La shape de salida del projector coincide con el ancho de salida configurado.
2. La tabla de texto congelada y el codificador de visión congelado tienen cero parámetros que requieran gradiente.
3. La pérdida coseno es 0 en vectores idénticos y 2 en vectores antiparalelos.
4. Un gradiente llega a los pesos del projector tras un backward pass.
5. La pérdida en el paso 200 es menor que en el paso 0.

### Lo que envías

Los pesos del projector son el único artefacto nuevo. En inferencia el codificador aún corre su forward pass, luego el projector, y la salida aterriza en el espacio de texto. La misma shape aparece en cada modelo adapter abierto: agrupa, proyecta, entrena solo.

### El siguiente paso, para la discusión

El coseno por par alinea la dirección; una pérdida contrastiva por batch empujaría además cada imagen lejos de los otros captions del lote. Para un decodificador que ancla cada palabra, la cross-attention de consultas de texto hacia los 197 tokens de imagen reemplaza el vector agrupado; ese es el capstone siguiente.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué coseno y no error cuadrático medio? Esperado: la alineación significa la misma dirección en el espacio conjunto, no vectores iguales; el coseno es invariante a escala, así que el projector no es castigado por una norma que la tabla de texto tenga por casualidad.
- **Nivel 2:** ¿Qué cambia una temperatura aprendida sobre el coseno? Esperado: una superficie de pérdida más afilada o más plana; demasiado pequeña da gradientes ruidosos y demasiado grande mesetas altas, como muestra el ejercicio.
- **Nivel 3:** La ejecución del capstone se detiene cerca de 0.80 tras 200 pasos. ¿Es un piso? Esperado: no; es la pérdida de una ejecución a 200 pasos. El projector tiene 1024 unidades ocultas para 32 pares, así que más pasos o una tasa distinta pueden empujar la pérdida más abajo; en pares naturales, las características del codificador fijan hasta dónde puede llegar la alineación.
- **Nivel 3:** ¿Cómo se relaciona este módulo con un bridge basado en consultas? Esperado: ese bridge termina en el mismo tipo de proyección al ancho de texto; la diferencia es que primero comprime los tokens mediante queries aprendidos en vez de agruparlos.

## Respuestas incorrectas

- "Haz fine-tuning también del encoder; son solo 86M de parámetros." El take-home da partes congeladas por una razón: unas pocas decenas de pares no pueden enseñarle nada al codificador, y el test que revisa la tabla congelada fallaría.
- "Usa una sola capa lineal; basta para una rotación." Las dos bases difieren en más que una rotación; la no-linealidad es lo que permite que un pliegue cierre la brecha.
- "Sáltate los tests; la pérdida bajó." La pérdida puede caer por un bug de shape o por una fuga hacia las partes congeladas; los tests fijan el contrato que la pérdida sola no puede.

## Enseñado en

El [capstone de proyección](../../../phases/19-capstone-projects/60-projection-layer-modality-align/) especifica el módulo, la pérdida, el loop y los cinco tests, y el [capstone de fusión por cross-attention](../../../phases/19-capstone-projects/61-cross-attention-fusion/) es el paso después de él.