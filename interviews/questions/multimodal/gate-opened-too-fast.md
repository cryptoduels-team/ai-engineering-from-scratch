---
id: gate-opened-too-fast
title: A gated VLM fine-tune that forgot how to write
card: multimodal
kind: debug
level: 3
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, ml-depth]
tags: [gated-cross-attention, catastrophic-forgetting, fine-tuning, flamingo]
minutes: 12
lessons: [phases/12-multimodal-ai/04-flamingo-gated-cross-attention, phases/19-capstone-projects/61-cross-attention-fusion]
manuals: []
practice: []
cheatsheet: [vlm-architectures, vlm-from-scratch]
related: [multimodal/perceiver-fixed-tokens, multimodal/cross-attention-mask-bug]
updated: 2026-11-03
---

Haces fine-tuning de un modelo construido como Flamingo, con un bloque de gated cross-attention después de cada pocas capas de un language model congelado, sobre un dataset pequeño de captioning. Los captions mejoran, pero la calidad de texto se degrada: el modelo divaga en prompts simples y pierde hechos que conocía. ¿Cuál es la causa probable, cómo la confirmas, y cómo la arreglas?

## Respuesta corta

Los gates se abrieron demasiado ancho y demasiado rápido. Cada capa gated suma al residual stream la tangente hiperbólica de un escalar aprendido por la salida de la cross-attention; en cero la capa es un no-op y el modelo es el modelo de texto preentrenado. Un learning rate alto en los gates, o sin regularización, deja que el ruido visual inunde el residual stream incluso cuando el prompt no tiene imagen. Confírmalo leyendo los valores de los gate por capa contra el base, y corriendo un eval solo de texto con los gates forzados a cero; arréglalo con una tasa más baja o un schedule en los gates, un mix de datos solo de texto, y una verificación de que las capas no suman nada cuando no hay imagen presente.

## Respuesta completa

### El mecanismo

```text
x_after = llm_block(x_before)
cross   = cross_attn(x_after, visual_latents)
x_next  = tanh(alpha) * cross + x_after
```

En la inicialización alpha es cero, así que el modelo es exactamente el language model congelado. A medida que alpha crece, la información visual se añade encima de la representación de texto. El residual hace que ni un gate totalmente abierto borre el camino de texto, pero un gate grande añade un término grande en cada cuarto bloque. Si la salida de la cross-attention es ruido, ese ruido llega a la salida.

### Por qué un fine-tune lo rompe

- Los gates son los parámetros más baratos de mover, así que un learning rate elegido para los pesos de cross-attention los empuja rápido.
- Un dataset solo de captions nunca muestra un prompt solo de texto, así que nada penaliza gates que suman términos visuales cuando no hay imagen a la que atender.
- Con pocas imágenes por prompt, la cross-attention enmascarada tiene poco que leer, y un gate abierto aun así suma su salida.

### Confirmar

1. Registra el valor del gate por capa. Compáralo con el checkpoint base y con el paso en que cayó la calidad de texto.
2. Corre el eval solo de texto con los gates forzados a cero. Si la calidad regresa, los gates son la causa.
3. Envía un prompt solo de texto por el modelo y mide la norma del término gated por capa. Debería estar cerca de cero cuando no hay imagen.

### Arreglar

- Una tasa de aprendizaje más bajo o un schedule de warm-up para los escalares de los gate, para que se abran a lo largo de la ejecución y no en los primeros pasos.
- Un mix solo de texto en los datos de fine-tuning, para que la pérdida cubra el caso que ve el producto.
- Un regularizador sobre los gates, o un límite a su magnitud.
- Una verificación de máscara: los tokens de texto sin imagen previa deben no atender a nada, y el término gated debe no sumar nada.
- Menos capas gated, si la tarea no necesita una en cada cuarto bloque.

### Por qué el diseño sigue siendo correcto

El gate es lo que permitió al trabajo original mantener intacto un language model de 70B congelado mientras aprendía a leer imágenes. La falla aquí está en el schedule, no en la arquitectura.

## Preguntas de seguimiento

- **Nivel 3:** ¿Qué compra la conexión residual una vez que el gate está abierto? Esperado: la representación de texto nunca se sobrescribe, solo se le suma; ni un gate totalmente abierto deja el camino de texto intacto, y por eso el arreglo es el schedule y no un rediseño.
- **Nivel 3:** ¿Cómo detectarías el mismo daño en un modelo que concatena tokens de imagen en vez de eso? Esperado: no hay gate que leer; el daño se muestra como un desplazamiento en los pesos del language model, así que compara el eval solo de texto antes y después, y congela el language model o limítalo a adapters.
- **Nivel 4:** Diseña un unit test que atrape esto antes del entrenamiento. Esperado: construye el bloque con alpha en cero y afirma que la salida es exactamente igual a la salida del bloque para una entrada solo de texto, luego pon un alpha grande y afirma que una entrada solo de texto con máscara vacía sigue siendo igual a la salida del bloque.
- **Nivel 4:** ¿Cómo decides cuántas capas gated mantener? Esperado: ablación de la frecuencia de inserción contra calidad de caption y calidad solo de texto en un solo eval; cada cuarto bloque es la referencia, y menos capas significan menos lugares por donde entrar ruido.

## Respuestas incorrectas

- "Los datos de captioning son demasiado pequeños; añade más imágenes." Más datos de caption sin prompts solo de texto empuja los gates aún más igual; el arreglo es el schedule de los gates y el mix de datos.
- "Descongela el language model para que se adapte a la entrada visual." Eso troca un problema de schedule por un olvido catastrófico del modelo de texto, que el diseño congelado existe para prevenir.
- "Reemplaza la gated cross-attention por el diseño más simple de concatenación." El síntoma es un problema de schedule; el gate es el mecanismo que protege el modelo de texto, y el diseño más simple no tiene esa protección.

## Enseñado en

La [lección de Flamingo](../../../phases/12-multimodal-ai/04-flamingo-gated-cross-attention/) explica por qué el gate arranca en cero y nombra un gate demasiado rápido como causa del rendimiento de texto degradado, y el [capstone de fusión por cross-attention](../../../phases/19-capstone-projects/61-cross-attention-fusion/) construye el bloque y el ejercicio del gate.