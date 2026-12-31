---
id: pick-a-unified-model
title: One open model to answer, edit and generate
card: multimodal
kind: design
level: 4
roles: [applied-ai-engineer, forward-deployed-ai-engineer]
rounds: [system-design]
tags: [unified-models, image-editing, latency, open-weights]
minutes: 15
lessons: [phases/12-multimodal-ai/14-show-o-discrete-diffusion-unified, phases/12-multimodal-ai/13-transfusion-autoregressive-diffusion, phases/12-multimodal-ai/12-emu3-next-token-for-generation, phases/12-multimodal-ai/11-chameleon-early-fusion-tokens]
manuals: []
practice: []
cheatsheet: [unified-multimodal]
related: [multimodal/show-o-parallel-decoding, multimodal/vq-tokenizer-ceiling]
updated: 2026-11-03
---

Una herramienta de diseño quiere lanzar, con pesos abiertos que puede hospedar, un modelo que responda preguntas sobre la imagen de un usuario, edite una región de ella bajo pedido, y genere una imagen nueva desde texto. La latencia por imagen debe quedar en segundos, no en minutos. Despliega las familias que considerarías, elige una, y enuncia el test que te haría cambiar la elección.

## Respuesta corta

Tres familias abiertas cubren comprensión y generación en un modelo: predicción next-token sobre códigos discretos, que hace todo con una sola pérdida pero gasta un pase por código y minutos por imagen; parches continuos con una pérdida de difusión junto a la pérdida de texto, que da la mejor fidelidad en unos 20 pases pero entrena dos pérdidas; y decoding discreto enmascarado, que mantiene una sola pérdida, llena una imagen en unos 16 pases, y obtiene la edición de regiones gratis de su objetivo de enmascarado. Para una herramienta que necesita edición y una latencia de segundos con pesos abiertos, empieza con la familia discreta enmascarada. Cambia la elección si un eval de fidelidad con tus propios prompts muestra que el techo del cuantizador molesta, o si el presupuesto de latencia no puede pagar dieciséis pases completos; la familia continua de doble pérdida toma el relevo entonces, con la edición hecha mediante denoising condicionado de la región.

## Respuesta completa

### Los requisitos, mapeados

| Requisito | Next-token sobre códigos | Continua de doble pérdida | Discreta enmascarada |
|---|---|---|---|
| Visual question answering | sí | sí | sí |
| Edición de región | posible, lento: regenerar códigos | posible mediante denoising condicionado | nativo: enmascarar los códigos de la región |
| Texto a imagen | sí, minutos por imagen | sí, unos 20 pases | sí, unos 16 pases |
| Entrenamiento | una pérdida | dos pérdidas a balancear | una cross-entropy sobre posiciones enmascaradas |
| Techo de fidelidad | el cuantizador, a 30.5 dB en la mejor referencia | sin cuantizador, unos 32 dB y más | el cuantizador |
| Pesos abiertos para hospedar | sí | sí | sí |

### Por qué la discreta enmascarada primero

La edición es la funcionalidad que distingue al producto, y el objetivo enmascarado es edición: enmascara una región, conserva el resto, añade el prompt, predice. Una latencia en las decenas bajas de pases cabe en un presupuesto de segundos. Una sola pérdida significa una sola receta de entrenamiento para operar. El modelo abierto de referencia envía generación de texto, preguntas y respuestas, texto-a-imagen e inpainting desde un solo checkpoint.

### Por qué no las otras dos primero

Next-token sobre códigos gasta miles de pases por imagen; la referencia sitúa una imagen de 512 por 512 en unos 2 minutos a una velocidad de decode típica, y una edición de región significa regenerar códigos en secuencia. El diseño continuo tiene la mejor fidelidad y sin techo de cuantizador, pero dos pérdidas en escalas distintas necesitan una búsqueda de pesos, y la edición necesita un sampler de denoising condicionado que escribes tú mismo.

### El eval que decide

1. Fidelidad: tu propio set de prompts, juzgado contra la referencia continua a pases equivalentes; si se muestra el techo del cuantizador, como textura fina perdida o texto ilegible en las imágenes, la elección cambia.
2. Calidad de edición: ediciones enmascaradas de región juzgadas por calidad de costura y adherencia al prompt.
3. Latencia a tu resolución y conteo de pases en tu hardware; dieciséis pases completos de un transformer grande aún pueden exceder un presupuesto.
4. Comprensión: el eval de preguntas y respuestas que ya corres, porque el modelo unificado no debe quedarse por detrás del modelo adapter que reemplaza.

### Notas operativas

Mantén el tokenizador fijo y versionéalo con el modelo; un cambio de tokenizer invalida cada código almacenado. Registra el schedule de máscara y el conteo de pases como parámetros de despliegue, porque trocan latencia por calidad en tiempo de serve sin reentrenar.

## Preguntas de seguimiento

- **Nivel 3:** ¿Cuál de las tres tareas da el objetivo enmascarado gratis, y por qué? Esperado: la edición de regiones; el entrenamiento predice códigos enmascarados a partir del resto, que es lo que pide una edición.
- **Nivel 4:** ¿Cómo haces una edición de región en el diseño continuo? Esperado: mantén fijos los parches fuera de la región a través de los pasos de denoising y denoisea solo la región, condicionada en el texto y el contexto; funciona, pero es un sampler que escribes, no un objetivo de entrenamiento.
- **Nivel 4:** ¿Por qué el conteo de pases se vuelve un parámetro de serving en el diseño enmascarado? Esperado: más pases confirman menos códigos cada uno y elevan la calidad, menos pases recortan latencia; el schedule se fija en inferencia, así que el producto puede trocarlos por solicitud.
- **Nivel 4:** ¿Qué medición única te dice que el cuantizador es el cuello de botella? Esperado: la reconstrucción del tokenizador de tus imágenes reales; si la reconstrucción ya pierde el detalle que a tus usuarios les importa, ningún generador sobre esos códigos puede recuperarlo.

## Respuestas incorrectas

- "Lanza el modelo next-token; una pérdida, un stack, sin compromiso." Minutos por imagen a la velocidad de decode de referencia rompe el requisito de latencia, y una edición de región regenera códigos en secuencia.
- "La fidelidad decide, así que toma el diseño continuo." La fidelidad es un requisito; la edición y la simplicidad operativa favorecen el diseño enmascarado hasta que un eval muestre que el techo molesta.
- "Elige el modelo con el mejor score de benchmark." El producto necesita tres tareas, una ruta de edición y un presupuesto de latencia; un benchmark cubre una de esas a lo mejor.

## Enseñado en

La [lección de Show-o](../../../phases/12-multimodal-ai/14-show-o-discrete-diffusion-unified/) sitúa las tres familias y nombra las tareas que cubre un checkpoint, la [lección de Transfusion](../../../phases/12-multimodal-ai/13-transfusion-autoregressive-diffusion/) da el diseño continuo, y la [lección de Emu3](../../../phases/12-multimodal-ai/12-emu3-next-token-for-generation/) da el costo por código de la generación next-token.