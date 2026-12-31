# Chameleon y los modelos multimodales de fusión temprana basados solo en tokens

> Todos los VLM que hemos visto hasta ahora mantienen las imágenes y el texto separados. Los tokens visuales salen de un encoder de visión, fluyen hacia un proyector y luego se encuentran con el texto dentro del LLM. Los vocabularios de visión y de texto nunca se solapan. Chameleon (Meta, mayo de 2024) preguntó: ¿y si se solaparan? Entrena un VQ-VAE que convierta una imagen en una secuencia de tokens discretos de un vocabulario compartido. Cada documento multimodal es ahora una sola secuencia — tokens de texto y tokens de imagen intercalados, una única pérdida autorregresiva. Efecto colateral: el modelo puede generar salidas de modalidad mixta — alternando tokens de texto e imagen en una sola llamada de inferencia. Esta lección lee la tesis de la fusión temprana (early fusion) y construye de extremo a extremo una versión de juguete.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript (stdlib, tokenizador VQ-VAE + decoder intercalado)
**Prerrequisitos:** Fase 12 · 05, Fase 8 (IA generativa)
**Tiempo:** ~180 minutos

## Objetivos de aprendizaje

- Explicar por qué un vocabulario compartido + una única pérdida cambia lo que el modelo puede hacer.
- Describir cómo un VQ-VAE tokeniza una imagen en una secuencia discreta compatible con el objetivo de predicción del siguiente token de un transformer.
- Nombrar los trucos de estabilidad de entrenamiento de Chameleon: QK-Norm, ubicación del dropout y orden de LayerNorm.
- Comparar Chameleon frente al enfoque Q-Former de BLIP-2 y describir cuándo es la elección correcta en cada caso.

## El problema

Los VLM basados en adaptadores (LLaVA, BLIP-2, Qwen-VL) tratan el texto y la imagen como dos cosas distintas. Un token de texto pasa por `embed(text_token)`; una imagen pasa por `visual_encoder(image) → projector → ... pseudo_tokens`. El modelo tiene dos rutas de entrada que se fusionan a mitad de camino.

Tres consecuencias:

1. El LLM solo puede consumir imágenes, no emitirlas. La salida es solo texto.
2. Los documentos de modalidad mixta (párrafos e imágenes alternados, como en un artículo) son incómodos — o procesas la entrada multimodal fuera del modelo o encadenas generaciones.
3. Desajuste de distribuciones. Los tokens visuales y los tokens de texto viven en regiones distintas del espacio oculto, lo que crea problemas sutiles de alineación.

Chameleon rechaza la premisa: las imágenes son simplemente secuencias de tokens discretos de un vocabulario compartido. Entrena el modelo con documentos intercalados, una pérdida, un decoder autorregresivo, y desbloqueas gratis la generación de modalidad mixta.

## El concepto

### VQ-VAE como tokenizador de imágenes

El tokenizador es un autoencoder variacional con cuantización vectorial. La arquitectura:

- Encoder: una CNN + ViT que mapea la imagen a un mapa de características espacial, por ejemplo 32x32 características de dimensión 256.
- Codebook: un vocabulario aprendido de K vectores (Chameleon usa 8192), también de dimensión 256.
- Cuantización: para cada característica espacial, se busca la entrada del codebook más cercana por distancia L2. Se reemplaza la característica continua por el índice entero.
- Decoder: una CNN que lleva las características cuantizadas de vuelta a píxeles.

Entrenamiento: pérdida de reconstrucción del VAE + commitment loss + pérdida del codebook. Los índices del codebook forman un alfabeto discreto para las imágenes.

Para Chameleon: una imagen se convierte en 32*32 = 1024 tokens tomados de un vocabulario de 8192. Pon esos IDs de imagen en el mismo espacio de IDs que los tokens BPE del texto. El tokenizador único de Chameleon tiene 65,536 entradas, y esa cifra ya incluye los 8192 códigos de imagen y los tokens especiales como los separadores de imagen. El transformer ve una secuencia, una pérdida.

### El vocabulario compartido

El vocabulario de Chameleon combina tokens de texto, tokens de imagen y separadores de modalidad. Cada token tiene un único ID. La capa de embeddings de entrada mapea cada ID a un vector oculto de dimensión D. La proyección de salida mapea el vector oculto de vuelta a los logits del vocabulario. Softmax elige el siguiente token, sea cual sea la modalidad.

Los separadores importan: las etiquetas `<image>` y `</image>` delimitan la secuencia de tokens de imagen. En el momento de la generación, si el modelo emite `<image>`, el software posterior sabe que los siguientes 1024 tokens son índices VQ que deben enviarse al decoder para renderizar los píxeles.

### Generación de modalidad mixta

La inferencia es predicción del siguiente token en el vocabulario compartido. Ejemplo de prompt: "Dibuja un gato y descríbelo." Chameleon emite:

```
<image> 4821 1029 2891 ... (1024 tokens de imagen) </image>
El gato es naranja, sentado en un alféizar...
```

El modelo elige el orden de forma autónoma — puede producir primero imagen y luego texto, primero texto y luego imagen, o intercalar. Mismo decoder, misma pérdida.

Compárese con los VLM de adaptadores, donde la generación es solo de texto. Chameleon reabre la cuestión de las modalidades de salida del modelo.

### Estabilidad de entrenamiento — QK-Norm, dropout y orden de LayerNorm

El entrenamiento en fusión temprana es inestable a escala. El artículo de Chameleon documenta tres trucos:

- QK-Norm. Aplicar LayerNorm a las proyecciones de query y key dentro de la atención, antes del producto punto. Evita la explosión de la magnitud de los logits a mayor profundidad. Lo usan varios modelos grandes posteriores a 2024.
- Colocación del dropout. Dropout después de cada suma residual, no solo después de la atención y del MLP. Se requiere más regularización cuando los gradientes de los tokens de imagen pueden dominar.
- Orden de LayerNorm. Pre-LN en la rama residual (lo estándar), más una LN extra en la skip connection del último bloque. Estabiliza el flujo de gradientes en la capa final.

Sin estos trucos, el entrenamiento de Chameleon de 34B de parámetros divergió en varios checkpoints. Con ellos, converge. La receta de entrenamiento es parte de la contribución tanto como la arquitectura.

### El techo de reconstrucción del tokenizador

El VQ-VAE tiene pérdida. Con 8192 entradas de codebook y 1024 tokens por imagen de 512x512, el PSNR de reconstrucción se limita a unos 26-28 dB. Esto basta para generación de imágenes reconocibles, pero es visiblemente peor que la difusión en espacio continuo (Stable Diffusion 3 alcanza 32+ dB).

El tokenizador es el cuello de botella. Tokenizadores mejores (MAGVIT-v2, IBQ, SBER-MoVQGAN) elevan ese techo. Emu3 (Lección 12.12) logra generación con calidad SDXL solo con un mejor tokenizador.

### Chameleon vs BLIP-2 / LLaVA

Chameleon (fusión temprana, vocabulario compartido):
- Una pérdida, un decoder.
- Genera salidas de modalidad mixta.
- El tokenizador es el techo de calidad.
- Costoso: un decoder VQ-VAE por cada imagen generada en la ruta de inferencia.

BLIP-2 / LLaVA (fusión tardía, torres separadas):
- Visión entra, solo sale texto.
- Reutiliza el LLM preentrenado.
- Sin cuello de botella de tokenizador para la comprensión.
- Barato: una sola pasada hacia adelante.

Elige según la tarea. Si necesitas generación de imágenes, la familia Chameleon. Si solo necesitas comprensión, un VLM de adaptadores es más simple y reutiliza más cómputo preentrenado.

### Fuyu y AnyGPT

Fuyu (Adept, 2023) es un enfoque relacionado: se omite por completo el encoder de visión separado, se alimentan los parches de imagen crudos por la proyección de entrada del LLM como si fueran tokens, sin tokenizador. Más simple que Chameleon; pierde la generación de salida con vocabulario compartido.

AnyGPT (Zhan et al., 2024) extiende Chameleon a cuatro modalidades: texto, imagen, voz y música. El mismo truco de VQ-VAE para cada una, con un transformer compartido. Generación any-to-any. Se cubre con más detalle en la Lección 12.16.

```figure
vq-codebook
```

## Úsalo

`code/main.py` construye de extremo a extremo un modelo de juguete de fusión temprana:

- Un cuantizador minúsculo al estilo VQ-VAE que mapea parches de 8x8 a índices del codebook (K=16).
- Un vocabulario compartido de (IDs de texto 0..31) + (IDs de imagen 32..47) + (separadores 48, 49).
- Un decoder autorregresivo de juguete (tabla de bigramas) entrenado con captions sintéticas + secuencias de tokens de imagen.
- Un bucle de muestreo que emite tokens de texto e imagen alternados dado un prompt.

El código mantiene el transformer intencionalmente minúsculo (bigramas) para que puedas trazar el flujo de señal de extremo a extremo.

## Entrégalo

Esta lección produce `outputs/skill-tokenizer-vs-adapter-picker.md`. Dada una especificación de producto (solo comprensión vs comprensión + generación, calidad de imagen requerida, presupuesto de costos), elige entre la familia Chameleon (fusión temprana) y la familia LLaVA (fusión tardía) y justifica la elección con heurísticas cuantitativas.

## Ejercicios

1. Chameleon usa K=8192 entradas de codebook y 1024 tokens por imagen de 512x512. Estima la relación de compresión frente a una imagen RGB de 24 bits. ¿Tiene pérdida? ¿Cuánta pérdida?

2. Una imagen 4K (3840x2160) con la misma densidad de VQ-VAE, ¿cuántos tokens de imagen produce? ¿Puede un modelo estilo Chameleon generar una imagen 4K en una sola llamada de inferencia? ¿Qué se rompe primero — el contexto, la calidad del tokenizador o la KV cache?

3. Implementa QK-Norm en Python puro. Dados un query y un key de 64 dimensiones, muestra el producto punto antes y después de LayerNorm. ¿Por qué es importante controlar la magnitud a mayor profundidad?

4. Lee la Sección 2.3 de Chameleon sobre estabilidad de entrenamiento. Describe el modo de fallo exacto que el artículo observó al entrenar a 34B sin QK-Norm. ¿Cuál fue la firma de la "explosión de normas"?

5. Extiende el decoder de juguete para que emita una respuesta de modalidad mixta dado un prompt de solo texto. Mide con qué frecuencia el modelo elige imagen-primero vs texto-primero, dada una distribución de los datos de entrenamiento de 60% texto-primero / 40% imagen-primero.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|------------------------|
| Fusión temprana | "Tokens unificados" | Imágenes convertidas a tokens discretos que comparten el vocabulario del transformer desde el primer paso |
| VQ-VAE | "Tokenizador de imágenes" | CNN + ViT + codebook que mapea imágenes a índices enteros que el transformer puede predecir |
| Vocabulario compartido | "Un solo diccionario" | Un único espacio de IDs de tokens que cubre texto + imagen + separadores de modalidad |
| QK-Norm | "Estabilizador de atención" | LayerNorm aplicado a query y key antes de su producto punto, evita la explosión de normas |
| Generación de modalidad mixta | "Salida de texto + imagen" | Inferencia que produce de forma autónoma tokens de texto e imagen intercalados en una sola pasada |
| Tamaño del codebook | "K entradas" | Cantidad de vectores discretos a los que el VQ-VAE puede cuantizar; intercambia compresión por fidelidad |
| Techo del tokenizador | "Límite de reconstrucción" | El mejor PSNR alcanzable al decodificar tokens VQ; acota la calidad de imagen del modelo |

## Lecturas adicionales

- [Chameleon Team — Chameleon: Mixed-Modal Early-Fusion Foundation Models (arXiv:2405.09818)](https://arxiv.org/abs/2405.09818)
- [Aghajanyan et al. — CM3 (arXiv:2201.07520)](https://arxiv.org/abs/2201.07520)
- [Yu et al. — CM3Leon (arXiv:2309.02591)](https://arxiv.org/abs/2309.02591)
- [Zhan et al. — AnyGPT (arXiv:2402.12226)](https://arxiv.org/abs/2402.12226)
- [Adept — Fuyu-8B blog (adept.ai)](https://www.adept.ai/blog/fuyu-8b)