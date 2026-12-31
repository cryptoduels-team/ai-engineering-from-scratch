# Capa de proyección para la alineación de modalidades

> Un codificador de visión produce tokens de imagen. Un decodificador de texto consume tokens de texto. Ambos viven en espacios vectoriales distintos. Un pequeño MLP de dos capas proyecta los tokens de imagen al espacio de embeddings de texto, y una pérdida de alineación coseno frente a un caption emparejado lleva ambos espacios a ponerse de acuerdo. Esa proyección es la pieza más pequeña de un modelo visión-lenguaje y la que más importa para la transferencia.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 19, lecciones 30-37 (fundamentos de la Track B)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Construir una proyección MLP de dos capas que mapee las características de la imagen al espacio de embeddings de texto.
- Construir una tabla de embeddings de texto simulada (sin tokenizador preentrenado, sin corpus real).
- Calcular una pérdida de alineación coseno entre los tokens de imagen proyectados y el embedding de un caption emparejado.
- Entrenar únicamente la proyección, con un codificador de visión congelado y una tabla de texto congelada.

## El problema

Tienes un codificador de visión (lecciones 58-59) que produce tokens de dimensión `vision_hidden = 768`. Tienes un decodificador de texto que quieres acoplar encima con dimensión de embedding `text_hidden = 512` (cualquier otro número es igual de plausible). El decodificador espera tokens con forma de texto. Los tokens de imagen no tienen forma de texto: viven en una base que el codificador aprendió durante un preentrenamiento solo de visión, sin relación alguna con los vectores de palabras del decodificador.

Una proyección MLP de dos capas (lineal, GELU, lineal) salva esa distancia. Es lo bastante pequeña (unos `768 * 1024 + 1024 * 512 = 1.3M` parámetros) para entrenarse en minutos en una sola GPU, y es la única pieza que debe aprender durante la fase de alineación. El codificador de visión permanece congelado. La tabla de embeddings de texto permanece congelada. Solo se mueve la proyección. Esta es la receta que LLaVA publicó en 2023, que BLIP-2 reformuló como un Q-Former y que todo VLM de pesos abiertos desde entonces ha adoptado de alguna forma.

## El concepto

```mermaid
flowchart LR
  Image[fixture de imagen] --> Enc[codificador ViT congelado]
  Enc --> Tok[tokens de imagen B x N x 768]
  Tok --> Pool[pool CLS]
  Pool --> Proj[proyección MLP de 2 capas]
  Proj --> Img[embedding de imagen B x 512]
  Caption[ids de subtítulos emparejados] --> Tab[tabla de texto congelada]
  Tab --> Txt[embedding de texto B x 512]
  Img --> Loss[pérdida de alineación coseno]
  Txt --> Loss
```

### Pooling antes de la proyección

El codificador de visión emite 197 tokens. El lado del texto tiene un único embedding a nivel de caption. Para alinearlos necesitas un vector a nivel de imagen por muestra. El pooling CLS es lo más simple: tomar el primer token del codificador y proyectarlo. El mean pooling sobre los 197 tokens es otra opción y es la que usa SigLIP. Ambos reducen los 197 vectores a uno.

### Por qué dos capas y no una

Una única proyección lineal puede rotar y reescalar, pero no puede corregir la base si los dos espacios tienen desajustes de curvatura. GELU entre dos capas lineales le da a la proyección un doblez no lineal, que empíricamente basta para alinear características al estilo CLIP con los embeddings de un modelo de lenguaje. Las proyecciones más profundas (LLaVA-NeXT usó GLU; Qwen-VL usó una pila de capas de atención) son extensiones; el MLP de dos capas es la línea base canónica y es lo que la cabeza de proyección del Q-Former de BLIP-2 trae internamente.

| Capa | Forma | Parámetros |
|-------|-------|------------|
| fc1 | `(vision_hidden, projection_hidden)` | `768 * 1024 + 1024` |
| activación | GELU | 0 |
| fc2 | `(projection_hidden, text_hidden)` | `1024 * 512 + 512` |

Unos 1.3M de parámetros para una cabeza `768 -> 1024 -> 512`.

### Pérdida de alineación coseno

Alinear no significa `image_emb == text_emb`. Alinear significa que `image_emb` apunte en la misma dirección que `text_emb` en el espacio conjunto. La pérdida coseno es `1 - cos_sim(image, text)`, y va de 0 (alineación perfecta) a 2 (direcciones opuestas). El entrenamiento la lleva hacia cero por par. La lección 62 generaliza a un lote contrastivo (InfoNCE) donde cada imagen debe quedar más cerca de su propio caption que de cualquier otro caption del lote; esta lección usa la versión por par para que la dinámica sea visible.

### El codificador congelado es el truco

El codificador de visión tiene 86M de parámetros. La tabla de texto tiene otros pocos millones. Entrenarlos todos desde un corpus simulado es inviable. Congelar ambos significa que los 1.3M de parámetros de la proyección son lo único que cambia, y unos cientos de pasos sobre pares sintéticos bastan para reducir la pérdida. Esta es exactamente la forma operativa de todo VLM basado en adapters: las partes pesadas permanecen congeladas, el puente ligero se entrena.

```figure
ch-projection-bridge
```

## Constrúyelo

`code/main.py` implementa:

- `MLPProjector(in_dim, hidden_dim, out_dim)`, un MLP lineal de dos capas con activación GELU.
- `MockTextEmbedding(vocab_size, dim)`, una tabla de embeddings congelada con inicialización determinista a partir de una semilla.
- `make_pair(seed, vocab_size)`, que sintetiza una muestra emparejada (imagen, caption). Los captions son secuencias cortas de ids; el embedding del caption se obtiene por mean pooling sobre los embeddings de los tokens.
- `cosine_alignment_loss(image_emb, text_emb)`, el objetivo por par `1 - cos_sim`.
- Un bucle de entrenamiento que ejecuta la proyección durante 200 pasos sobre 32 pares sintéticos (reutilizados en bucle), con el codificador de visión y la tabla de texto congelados, e imprime la pérdida cada 25 pasos.

Ejecútalo:

```bash
python3 code/main.py
```

Salida: el entrenamiento reporta una caída de la pérdida inicial, de alrededor de 1.07 a unos 0.80 dentro de los 200 pasos, lo que demuestra que la sola proyección puede acercar los tokens de imagen al espacio de texto. También se imprime la similitud coseno final por par.

## Úsalo

El mismo patrón aparece en todos los VLM de pesos abiertos:

- **LLaVA 1.5.** Proyección MLP de dos capas con GELU desde la dimensión oculta de CLIP-ViT-L a la dimensión de embedding de LLaMA. Codificador de visión congelado, LLM congelado, se entrena solo la proyección (y luego se descongela el LLM en la segunda etapa).
- **BLIP-2.** El Q-Former hace pasar 32 tokens de consulta aprendidos por cross-attention contra los tokens de imagen y luego proyecta a la dimensión de embedding del LLM. La cabeza de proyección al final del Q-Former es el análogo del MLP de esta lección.
- **MiniGPT-4.** Una única proyección lineal desde la salida del Q-Former de BLIP-2 a la dimensión de embedding de Vicuna.
- **Qwen-VL.** Adapter de cross-attention con varias capas, pero la pieza final es de nuevo una proyección a la dimensión de embedding del LM.

La forma varía, pero el papel es idéntico: hacer pooling de los tokens de imagen, proyectar a la dimensión de embedding de texto y entrenar solo.

## Tests

`code/test_main.py` cubre:

- la forma de salida del proyector coincide con el `out_dim` configurado
- la tabla de embeddings de texto congelada tiene cero parámetros `requires_grad`
- la pérdida coseno es cero con vectores idénticos y es 2 con vectores antiparalelos
- el gradiente del proyector fluye tras una pasada hacia atrás
- el bucle de entrenamiento reduce la pérdida entre el paso 0 y el paso 200

Ejecútalos:

```bash
python3 -m unittest code/test_main.py
```

## Ejercicios

1. Sustituye el pooling CLS por mean pooling sobre los 196 tokens de parche y compara la pérdida final tras 200 pasos. El mean pooling suele entrenar más rápido con datos sintéticos; CLS aprovecha mejor las muestras con imágenes naturales.

2. Añade una temperatura escalar aprendida a la pérdida coseno (`cos / tau`) y observa qué ocurre cuando el valor de `tau` es demasiado pequeño (ruido en el gradiente) o demasiado grande (la pérdida se estanca en un valor alto).

3. Cambia el MLP de dos capas por una sola capa lineal y cuantifica la diferencia de pérdida. La no linealidad importa más con características de imágenes naturales y menos con las sintéticas.

4. Añade una pequeña penalización L2 a los pesos del proyector y observa cómo interactúa con la alineación coseno (el coseno es invariante a la escala, así que la penalización sobre todo encoge direcciones no utilizadas).

5. Guarda los pesos del proyector, luego recárgalos junto al codificador de visión congelado y ejecuta inferencia sin pasada hacia atrás. Verifica que el proyector es el único artefacto nuevo que envías; el codificador sigue ejecutando su pasada hacia adelante en el momento del despliegue.

## Términos clave

| Término | Qué significa |
|------|---------------|
| Alineación de modalidades | El acto de hacer comparables los embeddings de imagen y de texto en un mismo espacio compartido |
| Cabeza de proyección | El módulo pequeño que mapea un espacio a otro, por lo general un MLP de 2 capas |
| Similitud coseno | Producto punto dividido por el producto de las normas L2 |
| Codificador congelado | El modelo de visión (o de texto) tiene todos los parámetros con `requires_grad=False` |
| Corpus simulado | Pares sintéticos usados para que el entrenamiento no dependa de la descarga de ningún dataset |

## Lecturas adicionales

- Paper de LLaVA para el entrenamiento en dos etapas (proyectar y luego descongelar el LM).
- Paper de BLIP-2 para el Q-Former como alternativa de proyección entrenable.
- Informe técnico de Qwen-VL sobre los adapters de cross-attention como cabezas de proyección más profundas.