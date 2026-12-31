---
id: vq-tokenizer-ceiling
title: Why the tokenizer caps a generated image
card: multimodal
kind: concept
level: 3
roles: [applied-ai-engineer]
rounds: [ml-depth]
tags: [vq-vae, tokenizer-ceiling, transfusion, image-generation]
minutes: 12
lessons: [phases/12-multimodal-ai/11-chameleon-early-fusion-tokens, phases/12-multimodal-ai/12-emu3-next-token-for-generation, phases/12-multimodal-ai/13-transfusion-autoregressive-diffusion, phases/12-multimodal-ai/14-show-o-discrete-diffusion-unified]
manuals: []
practice: []
cheatsheet: [unified-multimodal, image-generation-compared]
related: [multimodal/emu3-generation-cost, multimodal/early-or-late-fusion]
updated: 2026-11-03
---

En la familia de generación unificada, se dice que la calidad de una imagen generada está limitada por el tokenizador, no por el transformer. Explica por qué, muestra qué movió el techo entre dos generaciones de modelos, y di qué diseño evita el techo por completo y a qué costo.

## Respuesta corta

Un tokenizador de imagen discreto es con pérdida: el decodificador solo puede renderizar lo que llevan los códigos, así que la mejor imagen que el modelo puede producir jamás es la propia reconstrucción del tokenizador de una imagen real. El primer modelo de vocabulario compartido usó 1024 códigos por imagen de 512 por 512 desde un codebook de 8192 y reconstruía a cerca de 26 a 28 dB; la siguiente generación usó cuatro veces los códigos, 4096, y un codebook cuatro veces más grande, 32768, y alcanzó 30.5 dB, cerca de los 32 dB de la difusión latente continua. El diseño que evita el techo mantiene los parches de imagen continuos y entrena una pérdida de difusión sobre ellos junto a la pérdida de texto en un solo transformer; suelta el cuantizador y gana fidelidad, y paga con dos pérdidas en escalas distintas que balancear y un bucle de muestreo en tiempo de generación.

## Respuesta completa

### Por qué existe el techo

El transformer predice códigos. El decodificador convierte códigos en píxeles sin otra entrada. El detalle que el cuantizador desechó al codificar no puede volver: un transformer perfecto que prediga los códigos exactos de una imagen real renderiza la reconstrucción del tokenizador de esa imagen, nada mejor. La calidad de reconstrucción es por tanto una cota superior de la fidelidad a una imagen real, que es lo que mide las cifras de dB abajo. Las métricas de distribución miden una propiedad distinta y no comparten esta cota.

### Qué movió el techo

| Generación de modelo | Códigos por imagen de 512 por 512 | Codebook | Reconstrucción |
|---|---|---|---|
| el primer modelo de vocabulario compartido | 1024 | 8192 | cerca de 26 a 28 dB |
| el modelo de generación next-token | 4096 | 32768 | 30.5 dB |
| difusión latente continua, de referencia | continuo | ninguno | cerca de 32 dB |

Cuatro veces los códigos llevan cuatro veces el detalle espacial, y un codebook cuatro veces más grande lleva valores más finos por código. La contribución principal del modelo nuevo es un mejor tokenizer, y con él la predicción next-token igualó a un modelo de difusión en un benchmark de generación de imagen.

### El costo de más códigos

Cada código es un pase de decode en la generación next-token simple, así que cuatro veces los códigos son cuatro veces el tiempo de generación. El masked parallel decoding mantiene códigos discretos y predice todas las posiciones enmascaradas a la vez en unos 16 pases, lo que paga el costo de la grilla más grande.

### El diseño sin techo

Mantén la imagen continua. Proyecta parches con una capa lineal, como hace un vision transformer en su entrada, y entrena un transformer con dos pérdidas: cross-entropy sobre tokens de texto y una pérdida de flow-matching sobre parches de imagen ruidosos. No hay cuantizador que acote el detalle. El paper reporta un mejor score de imagen que un modelo discreto del mismo tamaño por 3 a 5 puntos. El precio: dos pérdidas de magnitud distinta cuyos pesos necesitan ajuste, una máscara de atención block-triangular, y un bucle de denoising de unas pocas decenas de pasos por imagen en tiempo de generación.

### Cuál elegir

Códigos discretos cuando un stack next-token debe manejar comprensión y la generación de imagen y video con una sola pérdida, y aceptas el techo del tokenizador. Parches continuos cuando la fidelidad de imagen es la prioridad y la plomería de doble pérdida es aceptable.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué la puntuación de reconstrucción del tokenizador es el número correcto de leer antes de entrenar el transformer? Esperado: es el techo; ninguna cantidad de escala del transformer eleva una imagen generada por encima de lo que el decodificador puede renderizar desde los códigos.
- **Nivel 3:** ¿Qué besides el codebook y el conteo de códigos eleva un tokenizador? Esperado: el diseño del cuantizador; los modelos más nuevos usan una familia de cuantizadores inverse-bottleneck que usa bien el codebook más grande, mientras que un codebook más grande ingenuo deja códigos sin usar.
- **Nivel 4:** ¿Cómo difiere la máscara de atención en el diseño continuo? Esperado: causal sobre tokens de texto, bidireccional entre los parches de una imagen, texto atiende a imágenes que se cerraron antes que él, y los parches de imagen atienden al texto anterior; una máscara block-triangular.
- **Nivel 4:** ¿De qué lado de este trade-off se sitúa el diseño discreto enmascarado? Esperado: discreto, con el techo del tokenizador, pero con decoding paralelo en unos pocos pases; troca la fidelidad de la difusión continua por entrenamiento más simple y muestreo rápido.

## Respuestas incorrectas

- "Escala el transformer y las imágenes se ven más nítidas." El transformer predice códigos; la nitidez más allá de la reconstrucción del tokenizador no existe en los códigos para predecir.
- "Un codebook más grande basta." El conteo de códigos fija el detalle espacial y el codebook fija el detalle de valor; el tokenizador más nuevo elevó ambos, y el diseño del cuantizador decide si un codebook grande se usa.
- "Los parches continuos son estrictamente mejores, así que los códigos discretos están obsoletos." Los parches continuos cuestan dos pérdidas a balancear y un bucle de denoising por imagen; la familia discreta mantiene una sola pérdida y un solo decoder para cada modalidad, y por eso ambas sobreviven.

## Enseñado en

La [lección de Chameleon](../../../phases/12-multimodal-ai/11-chameleon-early-fusion-tokens/) nombra el tokenizer como el techo de reconstrucción, la [lección de Emu3](../../../phases/12-multimodal-ai/12-emu3-next-token-for-generation/) muestra cómo un mejor tokenizer lo movió, y la [lección de Transfusion](../../../phases/12-multimodal-ai/13-transfusion-autoregressive-diffusion/) da el diseño continuo y sus costos.