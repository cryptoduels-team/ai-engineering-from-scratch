# Parches del codificador de visión

> Un modelo de visión que lee píxeles necesita un tokenizador para los píxeles. El patch embedding es ese tokenizador. Corta la imagen en una cuadrícula de cuadrados, aplana cada cuadrado, proyéctalo mediante una única capa lineal y añade una señal de posición 2D para que el transformer sepa dónde estaba cada cuadrado en la imagen original.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Lecciones 30-37 de la Fase 19 (fundamentos del Track B)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Tokenizar una imagen en una secuencia de longitud fija de patch embeddings.
- Implementar una proyección de parches basada en `Conv2d` que coincida con la matemática de unfold-then-linear.
- Construir un embedding de posición sinusoidal 2D determinista para que el orden de los tokens codifique la posición espacial.
- Verificar el número de parches, la forma del embedding y la equivalencia entre `Conv2d` y unfold en un fixture sintético.

## El problema

Un transformer consume una secuencia de vectores. Una imagen es una cuadrícula de 3 canales. Leer cada píxel como un token hace explotar la longitud de la secuencia: una imagen RGB de 224x224 son 150,528 tokens, algo que un transformer de 12 capas no puede permitirse en la atención. Leer la imagen como un único vector plano gigante descarta la localidad, de la que la capa de atención no puede recuperarse. El trabajo de la etapa frontal del codificador es comprimir la cuadrícula de píxeles en unos pocos cientos de tokens, cada uno de los cuales resume una región cuadrada.

El patch embedding resuelve esto con una única proyección lineal. Una imagen de 224x224 cortada en parches de 16x16 produce una cuadrícula de 14x14 con 196 parches. Cada parche se aplana desde `(3, 16, 16) = 768` valores de píxel en un solo vector, y luego una capa lineal lo mapea a la dimensión oculta del modelo. El transformer ve 196 tokens de dimensión `hidden` (comúnmente 768) más un token CLS. Esa es una secuencia que el resto de la red puede digerir.

## El concepto

```mermaid
flowchart LR
  Image[imagen 224x224x3] --> Cut[dividir en parches 16x16]
  Cut --> Grid[cuadrícula 14x14 de parches]
  Grid --> Flatten[aplanar cada parche]
  Flatten --> Proj[proyección lineal]
  Proj --> Tokens[196 tokens de dimensión oculta]
  Tokens --> Pos[sumar posición sinusoidal 2D]
  Pos --> Out[secuencia final de tokens]
```

### Por qué parches y no píxeles

La atención es cuadrática en la longitud de la secuencia. Una secuencia de 196 tokens cuesta `196 * 196 = 38,416` puntuaciones de atención por cabeza y por capa; una secuencia de 150,528 tokens cuesta `150,528 * 150,528 = 22.6 billion`. Los parches consiguen una reducción de 590,000x en el cómputo de atención, y una sola región de 16x16 contiene suficiente señal para tareas de visión de alto nivel. El costo es una pérdida de detalle espacial fino dentro de un parche, razón por la cual los stacks multimodales aguas abajo suelen ejecutar una segunda rama de alta resolución cuando importa la localización fina.

### Por qué basta una proyección lineal

Cada parche se trata como un vector independiente. La proyección aprende una base: detectores de bordes, filtros de color, texturas simples. Una única capa lineal es pequeña (`768 * 768 = 589,824` parámetros para ViT-Base) y entrena rápido. Existen stems convolucionales más profundos (el ViT "híbrido"), pero la proyección lineal plana es el estándar, y la mayoría de los codificadores modernos de pesos abiertos se distribuyen exactamente con esta forma.

### El truco de `Conv2d`

Una `Conv2d(in_channels=3, out_channels=hidden, kernel_size=patch_size, stride=patch_size)` sin padding da el mismo resultado numérico que unfold-then-linear, porque cada posición de salida calcula el producto punto entre los píxeles del parche y un filtro. La convolución es la proyección de parches, y la mayoría de las bases de código de producción la implementan así porque es más rápida en GPU y usa un reshape menos.

### Embeddings de posición

Los tokens no llevan ningún orden tras la proyección. El embedding sinusoidal 2D da a cada token una señal fija que codifica su posición `(row, col)`. La mitad de la dimensión del embedding codifica la posición de fila con sin/cos a múltiples frecuencias; la otra mitad codifica la posición de columna. La codificación es determinista, así que puedes cambiar de resolución sin reentrenar, y interpola limpiamente a cuadrículas que el modelo nunca vio durante el entrenamiento.

| Componente | Forma | Parámetros |
|-----------|-------|------------|
| Proyección de parches (`Conv2d`) | `(hidden, 3, patch, patch)` | `3 * P * P * hidden + hidden` |
| Embedding de posición (fijo) | `(num_patches, hidden)` | 0 (calculado, no aprendido) |
| Token CLS (aprendido) | `(1, hidden)` | `hidden` |

Para ViT-Base/16 a resolución 224: 590,592 parámetros en la proyección, 768 en el token CLS, y cero para la posición sinusoidal. La siguiente lección (59) apila un transformer de 12 capas sobre esta etapa frontal.

### La equivalencia como verificación de consistencia

El paso de parches tiene dos formas de escribirse: una proyección `Conv2d` y un unfold-then-linear explícito. Deben producir la misma salida con los mismos pesos. Si no la producen, la matemática del unfold está mal, y el resto del codificador está construido sobre arena. Las pruebas de esta lección ejercitan esa equivalencia.

```figure
ch-patch-tokenizer
```

## Constrúyelo

`code/main.py` implementa:

- `PatchEmbed`, un `nn.Module` que envuelve `Conv2d` para la proyección de parches.
- `sinusoidal_2d(grid_h, grid_w, dim)`, una función sin estado que construye la tabla de posición 2D.
- `VisionFrontEnd`, que compone el patch embedding, la anteposición del CLS y la suma de posición en una sola pasada hacia adelante.
- Un helper `synthesize_image(seed)` que construye un fixture determinista de 224x224x3 a partir de `numpy.random`.
- Una demo que pasa una imagen fixture por la etapa frontal e imprime la forma de salida, la norma del token CLS y una fila del embedding de posición.

Ejecútalo:

```bash
python3 code/main.py
```

Salida: el fixture de 224x224 se tokeniza en una secuencia de forma `(1, 197, 768)`. El primer token es el CLS; los 196 siguientes son tokens de parche. Las normas del embedding de posición son uniformes dentro de una misma fila, que es la firma sinusoidal.

## Úsalo

La misma etapa frontal de parches aparece en todos los modelos de visión-lenguaje modernos: CLIP ViT-L/14, SigLIP, DINOv2, la familia Qwen-VL y el stack InternVL parten todos de una proyección de parches `Conv2d` más una señal de posición. Las diferencias entre familias viven aguas abajo (pooling con CLS vs sin CLS, tokens de registro, tamaños de parche variables 14 vs 16, resolución dinámica mediante posiciones interpoladas). El frontend de esta lección es el sustrato sobre el que se apoya cada uno de esos modelos.

## Pruebas

`code/test_main.py` cubre:

- el número de parches coincide con `(image_size / patch_size) ** 2`
- la forma de salida coincide con `(batch, num_patches + 1, hidden)`
- la proyección `Conv2d` coincide con el unfold-then-linear manual en un fixture pequeño
- la tabla de posición sinusoidal es determinista entre llamadas
- el token CLS hace broadcasting sobre la dimensión de batch sin fugas

Ejecútalas:

```bash
python3 -m unittest code/test_main.py
```

## Ejercicios

1. Sustituye la posición sinusoidal por un `nn.Parameter` aprendido y compara la pérdida de la primera época en una pequeña tarea sintética de clasificación. Las posiciones aprendidas ganan a resolución fija; la sinusoidal gana cuando cambias la resolución después del entrenamiento.

2. Cambia el `Conv2d` por un `nn.Unfold` explícito más `nn.Linear` y comprueba que las salidas coinciden dentro de la tolerancia de punto flotante. La misma matemática, dos formas de escribirla.

3. Añade soporte para tamaños de parche no cuadrados (p. ej., 32x16 para entradas de relación de aspecto ancha) y verifica que la tabla de posiciones maneja cuadrículas no cuadradas.

4. Perfila el paso de parches con tamaños de batch 1, 8, 64. La proyección de parches rara vez es el cuello de botella; las capas de atención aguas abajo dominan.

5. Entrena la etapa frontal como extractor de características congelado en un dataset sintético de formas con 4 clases (círculos, cuadrados, triángulos, estrellas). La salida del token CLS debería separarse linealmente.

## Términos clave

| Término | Qué significa |
|------|---------------|
| Parche | Una subregión cuadrada de la imagen, típicamente de 14x14 o 16x16 |
| Patch embedding | Proyección lineal de un parche aplanado a la dimensión oculta |
| Longitud de secuencia | Número de tokens tras la tokenización en parches, normalmente más el CLS |
| Posición sinusoidal | Señal sin/cos fija que codifica coordenadas 2D de la cuadrícula |
| Token CLS | Vector aprendido que se antepone a la secuencia como cabeza de pooling |

## Lecturas adicionales

- An Image is Worth 16x16 Words (ViT, 2021), por el planteamiento original del patch embedding.
- Attention Is All You Need (2017), por la fórmula de posición sinusoidal adaptada aquí a 2D.
- El paper de DINOv2 por los tokens de registro, una extensión que puedes añadir como ejercicio 6.