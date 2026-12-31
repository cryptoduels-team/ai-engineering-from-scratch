# Embeddings de tokens y embeddings posicionales

> Los ids son enteros. El modelo quiere vectores. Dos tablas de búsqueda se sitúan entre ambos, y la elección de la posicional determina qué puede aprender el modelo.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Lecciones de la Fase 04, lecciones de transformer de la Fase 07, y lecciones 30 y 31 de esta fase
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje
- Construir una tabla de búsqueda de embeddings de tokens que mapee los ids del vocabulario a vectores densos.
- Construir una tabla de búsqueda de embeddings posicionales aprendidos, indexada por posición.
- Construir un embedding posicional sinusoidal fijo, indexado por posición y sin parámetros.
- Componer el embedding de tokens y el embedding posicional en una única entrada para un bloque de transformer.
- Contrastar los embeddings aprendidos y los sinusoidales en generalización de longitud y número de parámetros.

```figure
cc-embedding-lookup
```

## El marco

El primer contacto del modelo con un id de token es la búsqueda de una fila en la matriz de embeddings de tokens. La matriz tiene una fila por cada id del vocabulario y una columna por cada dimensión del modelo. La búsqueda devuelve un vector que el resto del modelo trata como el significado del id. La retropropagación actualiza las filas que se usaron en el pase hacia adelante. A lo largo del entrenamiento, la geometría de esas filas aprende a codificar la similitud en direcciones.

Los ids de tokens por sí solos no tienen orden. El modelo necesita una segunda señal que le indique que la posición uno es distinta de la posición diecisiete. Las dos opciones dominantes para esa señal son un embedding posicional aprendido (una segunda tabla de búsqueda, con una fila por posición) y un embedding posicional sinusoidal fijo (una fórmula matemática sin parámetros). La elección tiene consecuencias. Una tabla aprendida es un parámetro y está acotada por la longitud máxima de contexto con la que se entrenó el modelo. Una tabla sinusoidal carece de parámetros en teoría y la fórmula se extiende a cualquier posición, pero el `SinusoidalPositionalEmbedding` de esta lección precomputa una tabla fija en `max_context_length` y su `forward` genera un error más allá de ese límite; por tanto, aquí ambos módulos imponen una longitud máxima de contexto. Aun cuando la tabla es lo bastante grande para indexar, el modelo puede seguir teniendo dificultades más allá de su longitud de entrenamiento.

Esta lección construye ambos y los compone con el embedding de tokens en una única entrada para el bloque de atención de la siguiente lección.

## El contrato de formas

La entrada a la etapa de embedding es un lote de ids de tokens de forma `(B, T)`. La salida es un tensor de forma `(B, T, D)`, donde `D` es la dimensión del modelo. Cada elemento del lote tiene la misma longitud de contexto `T`. Cada posición tiene la misma dimensión de vector `D`.

```mermaid
flowchart LR
    A["(B, T) ids de tokens"] --> B[búsqueda del embedding de tokens]
    B --> C["(B, T, D) vectores de tokens"]
    A --> D[difusión de posiciones 0..T-1]
    D --> E[búsqueda del embedding posicional]
    E --> F["(B, T, D) vectores de posición"]
    C --> G[suma elemento a elemento]
    F --> G
    G --> H["(B, T, D) entrada a la atención"]
```

La composición es una suma, no una concatenación. Sumar mantiene `D` constante a través de la red y deja que el modelo decida, característica por característica, si el significado del token o la posición domina en cada capa.

## La matriz de embeddings de tokens

El embedding de tokens es un tensor de parámetros de forma `(V, D)`, donde `V` es el tamaño del vocabulario. PyTorch lo expone como `nn.Embedding(V, D)`. En la inicialización, las entradas se generan a partir de una gaussiana pequeña, tradicionalmente con media cero y desviación estándar en torno a `0.02` para modelos de escala transformer. La inicialización exacta importa menos que el que se mantenga consistente entre ejecuciones.

El pase hacia adelante es una única operación de indexación. PyTorch mapea `(B, T)` ids int64 a `(B, T, D)` flotantes recolectando filas. El pase hacia atrás acumula gradientes solo en las filas que se tocaron en el pase hacia adelante. Dos filas que nunca aparecieron en el lote reciben gradiente cero en ese paso.

Un detalle sutil. El embedding de tokens y la proyección de salida al final del modelo suelen compartir pesos (weight tying). Cuando eso ocurre, cada pase hacia atrás toca todas las filas del embedding a través del lado de salida. La lección de aquí expone ambos como módulos separados, pero la misma matriz podría desempeñar ambos papeles en un modelo completo.

## El embedding posicional aprendido

El embedding posicional aprendido es un segundo `nn.Embedding` de forma `(max_context_length, D)`. La búsqueda se indexa por el id de posición `0, 1, 2, ..., T-1`. El pase hacia adelante difunde ese vector de posición a lo largo de la dimensión de lote.

La desventaja de la tabla aprendida es que no puede consultarse en la posición `T` si el modelo solo se entrenó hasta la posición `T-1`. La fila no existe. Los modelos de producción de tipo decoder-only que usan este esquema fijan la longitud máxima de contexto en la arquitectura y se niegan a procesar entradas más largas.

## El embedding posicional sinusoidal

El embedding posicional sinusoidal es una función de la posición al vector. La posición `p` y la característica `i` producen

```python
angle = p / (10000 ** (2 * (i // 2) / D))
emb[p, 2k]     = sin(angle)
emb[p, 2k + 1] = cos(angle)
```

La función no tiene parámetros. Cada posición tiene un vector único. La longitud de onda varía geométricamente a lo largo de las dimensiones de características. Las dimensiones inferiores tienen las longitudes de onda más cortas y codifican posición fina. Las dimensiones superiores tienen las longitudes de onda más largas y codifican posición gruesa.

La propiedad que se deriva de la elección conjunta de `sin` y `cos` es que el vector en la posición `p + k` es una función lineal del vector en la posición `p`. Eso le da a la capa de atención un camino fácil para aprender desplazamientos de posición relativa. El modelo no necesita un parámetro separado para expresar «mira cinco tokens atrás».

La lección calcula la tabla sinusoidal completa una vez en la construcción y accede a ella mediante indexación durante el pase hacia adelante.

## La composición

El pipeline de entrada hace tres cosas en orden. Leer los ids de tokens. Buscar los vectores de tokens. Sumar los vectores posicionales. Devolver la suma.

```mermaid
sequenceDiagram
    participant Caller
    participant Layer
    participant TokEmb
    participant PosEmb
    Caller->>Layer: forward(ids de forma (B, T))
    Layer->>TokEmb: ids -> (B, T, D)
    Layer->>PosEmb: 0..T-1 -> (T, D)
    Layer->>Layer: tok + pos (difundido en B)
    Layer->>Caller: (B, T, D)
```

La difusión (broadcasting) en el paso de suma replica el tensor posicional `(T, D)` a lo largo de la dimensión de lote. PyTorch lo gestiona automáticamente porque el tensor posicional tiene forma `(1, T, D)` después del unsqueeze.

## Análisis comparativo

La lección ejecuta ambas variantes sobre las mismas entradas e imprime dos diagnósticos.

El primero es el número de parámetros. La variante aprendida añade `max_context_length * D` parámetros además del embedding de tokens. La variante sinusoidal añade cero.

El segundo es la similitud del coseno entre embeddings en posiciones vecinas. La variante sinusoidal tiene un decaimiento suave y predecible porque la función es continua. La variante aprendida, en la inicialización, tiene una similitud casi aleatoria porque las filas se generan de forma independiente. Tras el entrenamiento, la variante aprendida normalmente desarrolla una estructura suave similar, pero tiene que descubrir esa estructura a partir de los datos.

## Lo que esta lección no hace

No construye codificación posicional rotatoria (RoPE) ni AliBi. Esas son las opciones modernas en transformers de producción. Ambas siguen el mismo contrato de formas que los embeddings de aquí (aplicar una transformación dependiente de la posición a vectores de forma `(B, T, D)`), pero se aplican en el paso de proyección de atención en lugar de en la entrada. La siguiente lección construye el bloque de atención, y una de las extensiones opcionales es integrar la codificación rotatoria en las proyecciones query-key de ese bloque.

No entrena el embedding. El entrenamiento requiere una pérdida, que requiere una salida del modelo, que requiere atención y un LM head. Eso corresponde a la siguiente lección y a la posterior.

## Cómo leer el código

`main.py` define tres módulos. `TokenEmbedding` envuelve a `nn.Embedding(V, D)`. `LearnedPositionalEmbedding` envuelve a `nn.Embedding(L, D)`. `SinusoidalPositionalEmbedding` precomputa la tabla y la expone como buffer. `EmbeddingComposer` une un embedding de tokens y un embedding posicional. La demo del final imprime las formas, los números de parámetros y el diagnóstico de similitud entre posiciones vecinas. Los tests de `code/tests/test_embeddings.py` fijan la forma, el comportamiento del broadcasting, el número de parámetros y la fórmula sinusoidal.

Ejecuta la demo. Después cambia la dimensión del modelo `D` de 64 a 32 y observa cómo cambian las bandas de longitud de onda sinusoidales.