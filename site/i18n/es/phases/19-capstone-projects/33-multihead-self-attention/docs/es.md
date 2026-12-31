# Multi-Head Self-Attention

> Una proyección lineal, tres vistas, H cabezas en paralelo, una máscara. El bloque de atención tal como lo usa el modelo en realidad.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Lecciones de la Fase 04, lecciones de transformer de la Fase 07, lecciones 30 a 32 de esta fase
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje
- Implementar una proyección Query/Key/Value por lotes como una única capa lineal dividida en H cabezas.
- Calcular la atención escalada de producto punto con la normalización y el manejo de dtype correctos.
- Aplicar una máscara causal que impide que una posición atienda a posiciones futuras.
- Inspeccionar los pesos de atención por cabeza para una entrada fija y razonar a qué atiende cada cabeza.
- Entrenar un bloque de atención pequeño en una tarea de juguete y observar cómo baja la pérdida a medida que las cabezas se especializan.

```figure
cap-multihead-attention
```

## El marco

La atención es la función que permite que la representación de un token extraiga información de otros tokens de la misma secuencia. Self-attention significa que las consultas, las claves y los valores se derivan todos de la misma entrada. Multi-head significa que la proyección se divide en H problemas de atención en paralelo cuyas salidas se concatenan y se proyectan de vuelta.

El patrón de implementación eficiente es una única capa lineal que proyecta de `D` a `3 * D` y se divide en tres vistas, y luego se hace reshape a H cabezas de tamaño `D // H` cada una. El matmul, el softmax y la suma ponderada se realizan como operaciones tensoriales por lotes, de modo que las cabezas se ejecutan en paralelo en el acelerador.

Esta lección construye ese bloque. También añade la máscara causal para que el mismo código funcione como la capa de atención en un modelo de lenguaje decoder-only. La siguiente lección apila el bloque en un transformer completo y la lección posterior lo entrena.

## El contrato de formas

La entrada es `(B, T, D)`. La salida es `(B, T, D)`. La máscara es `(T, T)` o difundible a esa forma. Dentro del bloque, los tensores intermedios tienen forma `(B, H, T, d_head)` donde `d_head = D // H`. La restricción es `D % H == 0`.

```mermaid
flowchart LR
    A["(B, T, D) entrada"] --> B[Lineal D -> 3D]
    B --> C["se divide en Q, K, V"]
    C --> D["redimensionar a (B, H, T, d_head)"]
    D --> E["scores = Q @ K.T / sqrt(d_head)"]
    E --> F[aplicar máscara causal]
    F --> G[softmax sobre las claves]
    G --> H["context = weights @ V"]
    H --> I["redimensionar a (B, T, D)"]
    I --> J[salida Lineal D -> D]
    J --> K["(B, T, D) salida"]
```

Las dos capas lineales (la proyección QKV y la proyección de salida) son los únicos parámetros del bloque. La máscara, el softmax, los matmul y los reshapes carecen de parámetros.

## La división QKV

La implementación ingenua tiene tres capas lineales separadas, una para Q, otra para K y otra para V. La eficiente tiene una única capa que produce `3 * D` características y divide el resultado. Ambas son matemáticamente equivalentes porque tres multiplicaciones matriciales separadas por pesos `(D, D)` son exactamente una multiplicación matricial por un peso `(3D, D)` apilado a partir de ellas.

La versión eficiente es más rápida porque el acelerador lanza un matmul en lugar de tres. También es más fácil de inicializar porque las tres submatrices viven en el mismo tensor de parámetros y pueden inicializarse juntas.

## El reshape de cabezas

Tras la división, cada uno de Q, K y V es `(B, T, D)`. Para convertir eso en H problemas de atención en paralelo, hacemos reshape a `(B, T, H, d_head)` y transponemos a `(B, H, T, d_head)`. La dimensión de cabezas queda ahora junto a la dimensión de lote, de modo que PyTorch trata la atención por cabeza como una operación por lotes a lo largo de `B * H` instancias independientes.

La dimensión d_head permanece al final para que el matmul de scores `Q @ K.transpose(-2, -1)` la contraiga. El resultado son `(B, H, T, T)` scores de atención por cabeza.

## El escalado

Los scores se dividen por `sqrt(d_head)` antes del softmax. Sin ese escalado, los productos punto crecen a medida que `d_head` crece y empujan al softmax hacia un régimen en el que una entrada concentra casi toda la masa y las demás son prácticamente nulas. Los gradientes en ese régimen son diminutos y el aprendizaje se estanca. Dividir por `sqrt(d_head)` mantiene la varianza de los scores aproximadamente constante entre tamaños de cabeza.

## La máscara causal

Un modelo de lenguaje decoder-only solo puede condicionar en el pasado al predecir el siguiente token. La máscara lo garantiza. Concretamente, antes del softmax, cada entrada por encima de la diagonal de la matriz de scores `(T, T)` se reemplaza por infinito negativo. Tras el softmax, esas posiciones reciben peso cero.

```mermaid
sequenceDiagram
    participant Q
    participant K
    participant Scores
    participant Mask
    participant Softmax
    participant V
    Q->>Scores: Q @ K.T (B, H, T, T)
    Scores->>Scores: dividir por sqrt(d_head)
    Mask->>Scores: fijar el triángulo superior en -inf
    Scores->>Softmax: softmax por filas sobre las claves
    Softmax->>V: weights @ V -> (B, H, T, d_head)
```

Registramos la máscara como buffer en la construcción para que viva en el mismo dispositivo que el modelo y no forme parte del grafo de gradientes. La máscara cubre la longitud máxima de contexto que el bloque llegará a ver. En el momento del forward, recortamos la esquina superior izquierda `(T, T)`.

## La proyección de salida

Después de los vectores de contexto por cabeza `(B, H, T, d_head)`, transponemos de vuelta a `(B, T, H, d_head)`, hacemos reshape a `(B, T, D)` y aplicamos una proyección lineal final `(D, D)`. La proyección de salida permite que el modelo mezcle las cabezas. Sin ella, las H cabezas solo podrían recombinarse a través de las capas posteriores y el bloque quedaría artificialmente limitado.

## Inspección de los pesos de atención

La lección expone una bandera `return_weights=True` en el forward pass. Cuando está activada, el bloque devuelve los pesos de atención por cabeza de forma `(B, H, T, T)` junto con la salida. La demo imprime un mapa de calor de los pesos de una cabeza sobre una entrada corta para que puedas ver la estructura de triángulo causal y el foco por posición.

En un modelo entrenado, distintas cabezas aprenden patrones distintos. Algunas cabezas atienden al token inmediatamente anterior. Algunas atienden al inicio de la secuencia. Algunas reparten la atención casi uniformemente. El gancho de inspección es el punto de entrada para ese trabajo de interpretabilidad.

## La demo de entrenamiento

La demo al final de `main.py` conecta el bloque de atención a una cabeza LM diminuta y entrena todo el conjunto en una tarea de repetición. Cada fila de la entrada es un único id aleatorio replicado a lo largo del contexto. El objetivo es la entrada desplazada una posición, de modo que el modelo debe aprender que el siguiente token es igual al token anterior. La pérdida es la entropía cruzada. Con H=4, D=32, T=12 y un vocabulario de 64, la pérdida cae desde el nivel de azar (alrededor de `log(64) ~ 4.16`) hasta muy por debajo de `1.0` en tres épocas en CPU.

El propósito de la demo no es entrenar un modelo útil. El propósito es confirmar que los gradientes fluyen por cada pieza del bloque y que las cabezas aprenden algo en un problema donde la respuesta es evidente.

## Lo que esta lección no hace

No añade un bloque feed-forward. La capa del transformer en un modelo real es la atención seguida de un MLP de dos capas, con una conexión residual y layer norm alrededor de cada una. La siguiente lección añade esas piezas.

No implementa codificación posicional rotary o AliBi. Ambas se aplican en el paso de proyección QKV del mismo bloque, pero constituyen una unidad didáctica aparte. El bloque tal como se construye aquí es compatible con cualquiera de las dos transformando Q y K antes del matmul.

No implementa la caché KV para inferencia. Cachear las claves y los valores entre pases forward es la optimización que hace rápida la decodificación autorregresiva. Cambia el contrato de formas en los tensores K y V, pero no en Q. Pertenece a la lección de inferencia.

## Cómo leer el código

`main.py` define `MultiHeadSelfAttention`. La clase contiene dos capas lineales y un buffer de máscara registrado. El forward proyecta, hace reshape, calcula los scores, aplica la máscara, hace softmax, pondera, vuelve a hacer reshape y proyecta de nuevo. La demo del final construye un modelo pequeño que envuelve la atención con embeddings de token y posicionales y una cabeza LM, lo entrena en una tarea de copia durante tres épocas e imprime la curva de pérdida y un mapa de calor de la atención por cabeza. Las pruebas en `code/tests/test_attention.py` fijan el contrato de formas, la propiedad de causalidad, la propiedad del softmax, la propiedad de la división por cabezas y el flujo de gradientes.

Ejecuta la demo. Después aumenta `n_heads` de 4 a 8 (manteniendo `d_model=32`, así que `d_head=4`) y observa cómo cambia el mapa de calor.