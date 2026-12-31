# Bloque Transformer desde cero

> Un bloque es la unidad de todo LLM decoder moderno. Layer norm, atención multicabeza, residual, MLP, residual. La variante pre-LN entrena de forma estable sin warmup. La variante post-LN es la que presentó el artículo original. Esta lección construye ambas, lado a lado, y muestra cuál sobrevive una pila de 12 capas con tasas de aprendizaje comunes.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 19, lecciones 30 a 33 (tokenizador, embeddings, matemática de la atención, data loader por lotes)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Construir un bloque transformer en PyTorch a partir de sus cuatro piezas móviles: LayerNorm, atención causal multicabeza, conexiones residuales y MLP por posición.
- Colocar los LayerNorm en dos configuraciones (pre-LN y post-LN) y explicar por qué una entrena de forma estable sin warmup.
- Implementar el enmascaramiento causal dentro de la atención multicabeza para que el token `i` no pueda ver los tokens `j > i`.
- Rastrear el flujo de gradientes a través de ambas variantes en una pila de 12 capas y leer el resultado sin justificaciones vagas.
- Reutilizar el bloque como unidad intercambiable cuando la siguiente lección ensamble un GPT de 124 millones de parámetros.

## El problema

Un transformer es un mismo bloque repetido. Equivócate una vez con ese bloque, repítelo doce veces, y publicas un modelo que diverge en la primera época o que necesita hacks de warmup el resto del camino. Los dos modos de fallo que verás en esta lección no son exóticos. Aparecen la primera vez que un estudiante apila bloques de forma ingenua. Uno es la capa de atención atendiendo al futuro. El otro es el LayerNorm colocado donde no puede domar la señal residual en profundidad.

La corrección es mecánica una vez que la ves. El bloque tiene exactamente dos caminos residuales y exactamente dos posiciones de normalización. Elige bien las posiciones y el resto de la pila es solo gestión de detalles.

## El concepto

Todo bloque transformer decoder-only es una función que recibe un tensor de forma `(batch, sequence, embedding)` y devuelve un tensor con la misma forma. Dentro, dos subcapas hacen el trabajo.

```mermaid
flowchart TB
  X[Embedding de entrada<br/>forma B, T, D] --> N1[LayerNorm 1]
  N1 --> MHA[Atención causal multicsabeza]
  MHA --> R1[Sumar residual]
  X --> R1
  R1 --> N2[LayerNorm 2]
  N2 --> MLP[MLP por posición<br/>D a 4D a D]
  MLP --> R2[Sumar residual]
  R1 --> R2
  R2 --> Y[Salida, misma forma]
```

Esta es la variante pre-LN. El LayerNorm queda dentro de la rama residual, antes de la subcapa. La conexión residual lleva la señal sin normalizar hacia adelante.

La variante post-LN mueve el LayerNorm a después de la suma residual.

```mermaid
flowchart TB
  X[Entrada] --> MHA[Atención causal multicsabeza]
  MHA --> R1[Sumar residual]
  X --> R1
  R1 --> N1[LayerNorm 1]
  N1 --> MLP[Position wise MLP]
  MLP --> R2[Sumar residual]
  N1 --> R2
  R2 --> N2[LayerNorm 2]
  N2 --> Y[Salida]
```

La forma es idéntica. El comportamiento en entrenamiento no. Con post-LN, el gradiente que regresa por el camino residual debe atravesar el LayerNorm. A doce capas de profundidad y con una tasa de aprendizaje de `3e-4`, ese gradiente se reduce lo suficiente como para necesitar una programación de warmup. Pre-LN deja el camino residual sin normalizar, así que los gradientes se propagan limpiamente hasta la capa de embeddings. Pre-LN es la configuración que se usa desde GPT-2 en adelante por esa razón.

### Atención causal multicabeza

La subcapa de atención proyecta la entrada de tres formas en tensores query, key y value. Cada uno se reformatea de `(B, T, D)` a `(B, H, T, D/H)`, donde `H` es el número de cabezas. La atención de producto punto escalado calcula `softmax(Q K^T / sqrt(d_k))` por cabeza, enmascara el triángulo superior con infinito negativo, aplica la máscara vía softmax y luego multiplica por `V`. Las cabezas se vuelven a concatenar en un único tensor `(B, T, D)` y se proyectan una vez más. La máscara es la única pieza que hace que el modelo sea causal. Olvida la máscara y entrenas un modelo que hace trampa.

### El MLP

El MLP por posición aplica la misma red de dos capas a cada token de forma independiente. El ancho oculto es cuatro veces el ancho del embedding, la activación es GELU y un dropout sigue a la segunda capa lineal. Dentro del MLP ningún token se comunica con otro. Toda la mezcla de tokens sucede en la atención.

### Las conexiones residuales hacen dos cosas

Hacen que el camino del gradiente sea aditivo a través de la profundidad, lo que mantiene la norma del gradiente a escala a lo largo de doce capas. También permiten que cada bloque aprenda una actualización aditiva a la representación acumulada en lugar de un reemplazo total. Ambos efectos explican por qué el bloque escala.

```figure
cc-transformer-block
```

## Constrúyelo

`code/main.py` implementa:

- `class LayerNorm` con escala y desplazamiento aprendibles, eps con sesgo, aplicado al vector de cada token.
- `class MultiHeadAttention` con `num_heads`, `head_dim = d_model // num_heads`, proyección QKV fusionada, máscara causal registrada, dropout de atención y dropout residual.
- `class FeedForward` con dos capas lineales, activación GELU, dropout.
- `class TransformerBlock` con un flag `pre_ln` que alterna entre las dos variantes.
- Una demo que construye una pila pre-LN de 6 capas y una pila post-LN de 6 capas con entradas idénticas e imprime (a) la forma de la salida, (b) la norma del gradiente en el embedding tras una pasada hacia atrás.

Ejecútalo:

```bash
python3 code/main.py
```

Salida: verificación de formas en ambas pilas y normas de gradiente lado a lado. El gradiente del embedding de la pila pre-LN es un orden de magnitud mayor que el de la pila post-LN a la misma tasa de aprendizaje, lo cual es la señal empírica de que pre-LN entrena sin warmup.

## Stack

- `torch` para el cálculo con tensores, autograd y toda la maquinaria de `nn.Module`.
- Sin `transformers`, sin pesos preentrenados. El bloque se implementa a partir de primitivas.

## Patrones de producción en el mundo real

Tres patrones convierten el bloque de libro de texto en algo que puedes llevar a producción.

**Proyección QKV fusionada.** Tres capas lineales separadas cuestan tres lanzamientos de kernel y tres matmuls. Una capa lineal de ancho `3 * d_model` hace el mismo trabajo en un solo lanzamiento y luego divide la salida por el último eje. El camino fusionado es más rápido en cualquier acelerador y coincide con lo que todas las implementaciones de referencia de GPT-2, LLaMA y Mistral incorporan.

**Búfer de máscara causal registrado.** La máscara depende solo de la longitud máxima de contexto. Resérvala una vez en la construcción con `register_buffer`, recorta la ventana activa en cada pasada hacia adelante y evita la asignación por llamada. Olvidar esto convierte la máscara en un punto crítico de asignación de memoria con contextos largos.

**Dropout en dos lugares, no en tres.** El dropout va después del softmax de la atención (dropout de atención) y después de la segunda capa lineal del MLP (dropout residual). Un dropout sobre el residual mismo rompe la identidad aditiva que permite que el gradiente fluya en profundidad. Algunas implementaciones tempranas se equivocaron en esto y lo pagaron con un entrenamiento frágil.

## Úsalo

- El bloque de esta lección se conecta directamente al ensamblaje del GPT en la lección 35 sin modificación.
- La variante pre-LN es la que usa todo LLM moderno de pesos abiertos. La variante post-LN es la que usó el artículo original de atención de 2017. Conocer ambas basta para leer cualquier arquitectura decoder que te encuentres.
- Cambia GELU por SiLU y tienes la activación de la familia LLaMA. Cambia LayerNorm por RMSNorm y tienes la normalización de la familia LLaMA. Mismo esqueleto.

## Ejercicios

1. Añade un flag `bias=False` a cada capa lineal del bloque. Los LLM modernos de pesos abiertos se publican sin sesgos en las capas lineales. Mide cuántos parámetros ahorras en un modelo de 12 capas y 768 de dimensión.
2. Reemplaza `nn.LayerNorm` por un RMSNorm escrito a mano y verifica que la forma de salida no cambia.
3. Añade un flag que devuelva los pesos de atención de la primera cabeza como un tensor `(B, T, T)`. Grafica el triángulo superior para confirmar que es cero después del softmax.
4. Construye una prueba de sanidad que pase un tensor `(2, 16, 384)` con `H=6` por ambas variantes y compruebe que las salidas de la pasada hacia adelante son diferentes (por ejemplo, `not torch.allclose`) cuando los pesos se inicializan de forma idéntica y el dropout está en cero.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|---------|----------------------|----------------------------|
| Pre-LN | "Pre norm" | LayerNorm dentro de la rama residual, antes de cada subcapa; el residual lleva la señal sin normalizar |
| Post-LN | "Post norm" | LayerNorm después de la suma residual; lo que presentó el artículo de 2017 y lo que necesita warmup |
| Máscara causal | "Máscara triangular" | El triángulo superior de los logits de atención fijado a infinito negativo para que el token i no pueda leer el token j cuando j es mayor que i |
| QKV fusionada | "Proyección combinada" | Una lineal de ancho 3D en lugar de tres lineales de ancho D; un kernel, un matmul |
| Flujo residual | "Skip connection" | El tensor sin normalizar que fluye de arriba abajo a través de cada bloque; a lo que cada bloque añade |

## Lecturas adicionales

- Fase 7, lección 02 (autoatención desde cero), para la matemática de la atención en la base de este bloque.
- Fase 7, lección 05 (transformer completo), para la versión encoder-decoder del mismo esqueleto.
- Fase 10, lección 04 (preentrenamiento de un mini GPT), para el procedimiento de entrenamiento en el que se integra este bloque.
- Fase 19, lección 35 (esta ruta), que apila doce de estos bloques en un modelo GPT.