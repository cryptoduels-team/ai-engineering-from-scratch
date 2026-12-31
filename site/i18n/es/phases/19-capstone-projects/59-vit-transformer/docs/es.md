# Codificador Vision Transformer

> Los parches por sí solos no ven. Un transformer pre-LN de 12 capas con 12 cabezas de atención convierte la secuencia de tokens de parche en una secuencia de tokens contextuales, con el token CLS agrupando las características de toda la imagen en su estado oculto final. Esta lección es la sala de máquinas de todo modelo de visión-lenguaje moderno.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Lecciones 30-37 de la Fase 19 (fundamentos del Track B)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Implementar un bloque transformer pre-LN con autoatención multi-cabeza y una subcapa feed-forward.
- Apilar 12 bloques con 12 cabezas para formar un codificador ViT-Base.
- Conectar el front end de parches de la lección 58 al codificador y ejecutar un pase hacia adelante.
- Verificar que el token CLS agrega información de cada parche.

## El problema

El embedding de parches produce una secuencia de 197 tokens, cada uno un vector sin ninguna conciencia de los demás parches. La imagen de un gato necesita que cada parche sepa qué parches contienen bigotes, cuáles contienen el fondo y cuáles contienen el ojo. El transformer es el mecanismo que construye esa conciencia, una capa de atención a la vez. Sin él, el front end de parches es un tokenizador ingenioso sin comprensión alguna.

La receta estándar es de doce bloques de profundidad y doce cabezas de anchura, con colocación pre-LayerNorm, activación GELU y una expansión feed-forward de 4x. Esa receta es la columna vertebral de CLIP ViT-L, SigLIP, DINOv2, la familia Qwen-VL, InternVL y todos los demás codificadores de visión de pesos abiertos de 2025-2026. La receta es lo bastante estable como para que puedas leer cualquiera de esos artículos y asumir esta forma de bloque, salvo que digan explícitamente lo contrario.

## El concepto

```mermaid
flowchart TB
  Input[secuencia de tokens B x 197 x 768] --> B1[Block 1]
  B1 --> B2[Block 2]
  B2 --> Dots[...]
  Dots --> B12[Block 12]
  B12 --> LN[LayerNorm final]
  LN --> Out[tokens contextuales B x 197 x 768]
```

```mermaid
flowchart LR
  Token[token x] --> N1[LayerNorm]
  N1 --> Attn[autoatención multicsabeza]
  Attn --> R1[+ residual]
  R1 --> N2[LayerNorm]
  N2 --> MLP[FFN: linear -> GELU -> linear]
  MLP --> R2[+ residual]
  R2 --> Out[token x']
```

### Pre-LN vs post-LN

El Transformer original colocaba la LayerNorm después del residual. Pre-LN (LayerNorm antes de cada subcapa) es la variante que usan todos los modelos de visión-lenguaje modernos, porque entrena de forma estable sin trucos de warm-up de la tasa de aprendizaje. La diferencia es una línea en el pase hacia adelante, y el flujo de gradientes a profundidad 12+ es como la noche y el día.

### Autoatención multi-cabeza

Cada cabeza proyecta el vector del token a su propia tripleta `(query, key, value)` con dimensión `head_dim = hidden / num_heads`. Con `hidden = 768` y `heads = 12`, cada cabeza tiene `dim = 64`. Las 12 cabezas atienden en paralelo, luego sus salidas se concatenan de vuelta a la dimensión 768 y pasan por una proyección de salida. El punto de multi-cabeza es que una cabeza puede aprender "atender al ojo del gato" mientras otra aprende "atender al gradiente del fondo" sin interferencias.

### Por qué la expansión feed-forward de 4x

La FFN va `hidden -> 4 * hidden -> hidden` con GELU en medio. El factor 4 es empírico y se ha mantenido en transformers de lenguaje y de visión desde 2017. Más pequeña (2x) subajusta; más grande (8x) sobreajusta con presupuesto de datos fijo. El MLP es donde el modelo almacena la mayor parte de sus hechos aprendidos, y el intermedio más ancho es donde residen.

| Componente | Parámetros a escala ViT-Base |
|-----------|------------------------------|
| proyección qkv por bloque | `3 * 768 * 768 = 1.77M` |
| proyección de salida por bloque | `768 * 768 = 590K` |
| FFN por bloque (expansión 4x) | `2 * 768 * 4 * 768 = 4.72M` |
| LayerNorm por bloque | `4 * 768 = 3K` |
| Total por bloque | unos 7.1M |
| 12 bloques | unos 85M |
| Sumando el front end | unos 86M en total |

ViT-Base es un codificador de 86M de parámetros. Eso es pequeño para los estándares de 2026 (SigLIP-So400M tiene 400M, el ViT de Qwen-VL tiene 675M), pero la arquitectura es idéntica salvo por la anchura y la profundidad.

### ¿Máscara causal o no?

Los Vision Transformers son encoder-only y bidireccionales: el token `i` puede atender al token `j` para cualquier par. Sin máscara. La autoatención del texto en el decodificador de la lección 61 usará una máscara causal (su cross-attention sobre los parches de imagen no), pero dentro del codificador de visión la atención está completamente conectada.

### Qué aprende el token CLS

El token CLS empieza como un parámetro aprendido, no tiene contenido de parche propio y acumula información mediante la atención a través de cada bloque. En la capa final, la fila CLS es un resumen vectorial de toda la imagen; las cabezas posteriores proyectan este único vector en logits de clase, embeddings contrastivos o claves de cross-attention para un decodificador de texto.

```figure
ch-cls-funnel
```

## Constrúyelo

`code/main.py` implementa:

- `MultiHeadSelfAttention`, con `qkv` y proyecciones de salida, las matemáticas de la atención de producto punto escalado y aserciones de formas.
- `FeedForward`, el MLP GELU con expansión 4x.
- `Block`, un bloque pre-LN que compone las subcapas de atención y feed-forward con residuales.
- `ViT`, una pila de 12 bloques con una LayerNorm final.
- `VisionEncoder`, que conecta `VisionFrontEnd` de la lección 58 con la pila `ViT` y expone un `forward()` que devuelve la secuencia contextual y el vector CLS agrupado.
- Una demo que pasa una imagen de prueba sintetizada de 224x224 por el codificador completo e imprime la forma de entrada, la forma de salida, el conteo de parámetros y la norma del CLS cada dos capas.

Ejecútalo:

```bash
python3 code/main.py
```

Salida: el fixture se codifica en un tensor `(1, 197, 768)`. La norma del CLS deriva hacia arriba a medida que las capas se componen y luego se estabiliza en la LayerNorm final. El total de parámetros reporta unos 86M.

## Úsalo

El codificador definido aquí es, salvo por anchura y profundidad, la misma pila de bloques que viene incluida en todos los VLM de pesos abiertos de 2025-2026. Las diferencias están en:

- **Anchura y profundidad.** ViT-Large es `hidden=1024, depth=24, heads=16`; SigLIP So400M es `hidden=1152, depth=27, heads=16`. Mismo bloque.
- **Cabeza de pooling.** Pooling de CLS (esta lección) vs pooling promedio (SigLIP) vs pooling por atención (VLM posteriores).
- **Manejo de posiciones.** Sinusoidal fijo (lección 58) vs 1D aprendido vs ALiBi vs RoPE 2D. Las matemáticas del bloque no cambian.
- **Tokens de registro.** DINOv2 antepone 4 tokens aprendidos adicionales. Una línea de código.

Esta pila de bloques es el sustrato. Las próximas lecciones (60-63) se apoyan sobre ella.

## Pruebas

`code/test_main.py` cubre:

- un bloque único preserva la forma y es invariante al tamaño de batch de entrada
- las puntuaciones de atención suman uno a lo largo del eje de las claves (sanidad del softmax)
- los caminos residuales están conectados (una entrada de ceros igualmente produce una salida no nula vía el token CLS)
- un pase hacia adelante por una pila de 4 capas produce la forma correcta
- los gradientes fluyen hasta la proyección de parches desde la salida del CLS

Ejecútalas:

```bash
python3 -m unittest code/test_main.py
```

## Ejercicios

1. Agrega tokens de registro (4 vectores aprendidos antepuestos después del CLS) y vuelve a ejecutar. Compara la suavidad de los mapas de atención mediante la entropía de la distribución softmax en la última capa.

2. Cambia pre-LN por post-LN y entrena durante una época sobre un clasificador sintético de formas. Observa cuál entrena de manera estable sin warm-up del LR.

3. Implementa el enmascaramiento causal como un argumento `attn_mask` para que el mismo bloque pueda reutilizarse como bloque decodificador. La forma de la máscara es `(seq, seq)`, triangular inferior.

4. Perfila un pase hacia adelante con tamaños de batch 1, 8, 64 usando `torch.profiler`. La capa MLP domina el tiempo de reloj, no la atención.

5. Reemplaza las proyecciones q-k-v de una cabeza de atención con un adaptador LoRA de bajo rango, congela el resto y verifica que el gradiente solo fluye donde esperas.

## Términos clave

| Término | Qué significa |
|------|---------------|
| Pre-LN | LayerNorm aplicada antes de cada subcapa en lugar de después |
| Autoatención | Cada token atiende a todos los demás tokens de la misma secuencia |
| Multi-cabeza | La dimensión oculta se divide entre `H` cabezas de atención independientes |
| Expansión FFN | La capa feed-forward se ensancha a `4 * hidden` antes de contraerse |
| Pooling de CLS | Usar el estado oculto final del primer token como resumen de la imagen |

## Lecturas adicionales

- An Image is Worth 16x16 Words (ViT, 2021) para la receta del codificador.
- DINOv2 (2023) para los tokens de registro y el objetivo de preentrenamiento autosupervisado.
- SigLIP (2023) para la variante de pooling promedio y la pérdida contrastiva sigmoide usada en la lección 62.