# Ensamblaje del modelo GPT

> Doce bloques apilados, un embedding de tokens, un embedding de posiciones aprendido, un LayerNorm final y una cabeza de modelo de lenguaje con pesos compartidos. Ese es el modelo GPT completo de 124 millones de parámetros. Esta lección ensambla esas piezas en una clase funcional, cuenta los parámetros para confirmar que el modelo coincide con la forma de referencia de 124M y genera texto con muestreo multinomial, temperatura y top-k.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 19, lecciones 30 a 34
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Ensamblar el bloque transformer de la lección 34 en un modelo GPT completo: embedding de tokens, embedding de posiciones, N bloques, LayerNorm final y cabeza del modelo de lenguaje.
- Reproducir la configuración de 124 millones de parámetros: vocabulario 50257, contexto 1024, embedding 768, doce cabezas, doce capas.
- Compartir los pesos de la cabeza del modelo de lenguaje con el embedding de tokens y explicar por qué eso ahorra ~38 millones de parámetros a esta escala.
- Generar texto a partir de un prompt con muestreo multinomial, escalado por temperatura y truncamiento top-k, manteniendo la longitud de contexto con una ventana deslizante.
- Medir el recuento de parámetros y el coste del pase hacia adelante frente al objetivo de 124M.

## El problema

Un bloque transformer no hace nada por sí solo. Necesitas convertir los ids de tokens en vectores, mezclar información posicional, pasarlos por la pila y proyectar de vuelta a logits del vocabulario. Si olvidas cualquiera de esos cuatro pasos, el modelo falla al hacer forward, deriva en la información de posición o no puede hablar.

La forma del modelo también importa. El GPT-2 small de referencia tiene 124 millones de parámetros con exactamente la configuración de arriba. Los números no son magia. Vocabulario 50257 por embedding 768 es la tabla de tokens. Posiciones 1024 por 768 es la tabla de posiciones. Doce bloques con unos 7 millones de parámetros cada uno dan 84 millones. La cabeza final reutiliza la tabla de tokens mediante weight tying. Suma las piezas y llegas a 124 millones. Construir un modelo cuyo recuento de parámetros no coincide con la referencia es señal de que algo está mal cableado.

## El concepto

```mermaid
flowchart TB
  T[Identificadores de tokens<br/>forma B, T] --> E[Embedding de tokens<br/>50257, 768]
  T --> P[Búsqueda de posición<br/>0 a T-1]
  P --> PE[Embedding de posición<br/>1024, 768]
  E --> A[Suma]
  PE --> A
  A --> D[Dropout de embeddings]
  D --> B1[Block 1]
  B1 --> B2[Block 2]
  B2 --> Bk[...]
  Bk --> B12[Block 12]
  B12 --> L[LayerNorm final]
  L --> H[Cabeza LM<br/>atada al embedding de tokens]
  H --> O[Logits<br/>forma B, T, 50257]
```

Los ids de tokens se convierten en vectores de tokens. Los ids de posición se convierten en vectores de posición. Ambos se suman y se envían a través de la pila. El LayerNorm final es la única pieza fuera de los bloques que sobrevive en todas las variantes modernas. La cabeza del LM reutiliza la matriz del embedding de tokens; eso es lo que significa weight tying.

### Compartición de pesos (weight tying)

El embedding de tokens tiene forma `(vocab, d_model)`. La cabeza del modelo de lenguaje necesita proyectar desde `d_model` de vuelta a `vocab`. Una es la traspuesta de la otra. Compartir ambas significa literalmente el mismo tensor de parámetros, usado dos veces. Con vocabulario 50257 y d_model 768, la matriz tiene 38 millones de parámetros. Sin compartir, lo pagas dos veces. Compartidas, lo pagas una vez y además obtienes una señal de gradiente algo más limpia porque el embedding y la cabeza se actualizan juntos.

### El embedding de posiciones es aprendido, no sinusoidal

GPT-2 incluye un embedding de posiciones aprendido. La tabla de posiciones es un tensor de parámetros de forma `(1024, 768)`. El modelo busca las posiciones 0 a T-1 en cada forward y suma esa búsqueda al embedding de tokens. Este es el esquema posicional más simple (RoPE, ALiBi y el sesgo relativo de T5 son las alternativas) y es el que usa la referencia de 124M.

### Generación: temperatura, top-k, multinomial

La generación es autorregresiva. En cada paso, el modelo devuelve logits sobre el vocabulario completo en cada posición. Tomamos solo la última posición, dividimos por la temperatura, opcionalmente enmascaramos todos los logits salvo los k mejores a menos infinito, aplicamos softmax para obtener probabilidades y muestreamos un token de la distribución resultante.

```mermaid
flowchart LR
  P[Tokens del prompt] --> M[Propagación hacia delante del modelo]
  M --> Last[Tomar los logits de la última posición]
  Last --> T[Dividir por la temperatura]
  T --> K[Enmascarar al top k]
  K --> S[Softmax]
  S --> MN[Muestreo multinomial]
  MN --> A[Agregar al contexto]
  A --> Slide[Desplazar el contexto si > ctx_len]
  Slide --> M
```

Tres controles, tres comportamientos distintos. Temperatura cercana a cero colapsa a greedy. Temperatura uno coincide con la distribución natural del modelo. Top-k uno es greedy. Top-k cuarenta filtra la cola larga. Las combinaciones importan; la siguiente lección, sobre entrenamiento, usa la generación como señal de evaluación cualitativa.

```figure
cc-gpt-assembly
```

## Constrúyelo

`code/main.py` implementa:

- La dataclass `class GPTConfig` con los valores por defecto de 124M: `vocab_size=50257`, `context_length=1024`, `d_model=768`, `num_heads=12`, `num_layers=12`, `mlp_expansion=4`, `dropout=0.1`, `use_bias=True`, `weight_tying=True`.
- `class GPTModel` con embedding de tokens, embedding de posiciones, dropout de embeddings, doce `TransformerBlock`, LayerNorm final y un `lm_head` que comparte pesos con el embedding de tokens cuando la flag está activa.
- Una función auxiliar `count_parameters` que devuelve el recuento de parámetros únicos (de modo que el weight tying se respete en el recuento).
- Una función `generate` que aplica temperatura, top-k, muestreo multinomial y contexto con ventana deslizante.
- Una demo que construye el modelo, imprime el recuento de parámetros junto a la referencia de 124M y genera una secuencia corta a partir de un prompt fijo para mostrar el pipeline de extremo a extremo.

Ejecútalo:

```bash
python3 code/main.py
```

Salida: el recuento de parámetros junto a la referencia de 124M, los ids de tokens generados a partir de un prompt fijo, y una confirmación de que la cabeza del LM y el embedding de tokens comparten almacenamiento cuando la compartición está activada.

Para mantener la demo rápida, el script también ejecuta de extremo a extremo una configuración diminuta (`d_model=64`, `num_layers=2`) e imprime en línea la secuencia de tokens generada. La configuración de 124M se construye, pero solo se ejercitan su recuento de parámetros y un único pase hacia adelante.

## Stack

- `torch` para la matemática de tensores, el autograd y la infraestructura de módulos.
- `code/main.py` reimplementa localmente el mismo patrón de bloque de la lección 34.

## Patrones de producción en el mundo real

Tres patrones marcan la diferencia entre un modelo que corre y un modelo que llega a producción.

**Inicializa las proyecciones residuales con valores pequeños.** La proyección de salida de la atención y la segunda capa lineal del MLP alimentan directamente una suma residual. Inicializarlas con la misma desviación estándar que las demás lineales produce un flujo residual que crece con la profundidad y empuja el LayerNorm final a un régimen caliente. Escala la desviación estándar por `1 / sqrt(2 * num_layers)` en esas dos proyecciones; así el flujo residual se mantiene en un rango sensato a lo largo de las doce capas.

**Cachea el tensor de ids de posición, no lo recalcula cada vez.** `torch.arange(T)` asigna memoria nueva en cada forward. Asigna una sola vez en `__init__` para el contexto máximo, corta las primeras T entradas en cada llamada y te ahorras la vuelta al asignador.

**Comparte pesos a nivel de parámetro, no solo copiando.** Asignar `lm_head.weight = token_embedding.weight` comparte el tensor; copiar no. El optimizador necesita actualizar un parámetro y el grafo de autograd necesita una sola acumulación. Si copias, la cabeza se separa del embedding y el weight tying no te aporta nada.

## Úsalo

- La clase del modelo de esta lección tiene la misma forma que la que entrena la siguiente lección.
- Sustituir el embedding de posiciones aprendido por RoPE te da la familia LLaMA sin tocar el bloque ni la cabeza.
- Sustituir GELU por SiLU y LayerNorm por RMSNorm te da el resto de los cambios de la familia LLaMA.
- La función de generación funciona con cualquier fuente de logits, no solo con este modelo. Puedes tomar los logits de un archivo de GPT-2 preentrenado en la lección 37 y reutilizar el mismo bucle de generación.

## Ejercicios

1. Descomparte la cabeza del LM del embedding de tokens y vuelve a contar los parámetros. Verifica que el delta es 50257 por 768 = 38 millones.
2. Sustituye el embedding de posiciones aprendido por una tabla sinusoidal calculada en el momento de la construcción. Confirma que el modelo sigue haciendo forward y que el recuento de parámetros baja en 786,432.
3. Añade una flag `greedy=True` a la generación que omita el muestreo y elija el argmax. Confirma que la secuencia es determinista entre ejecuciones.
4. Añade un control `repetition_penalty` que divida el logit de cualquier token del prompt o del historial generado por una constante antes del softmax. Muestra, en un prompt fijo, que valores mayores que uno reducen el número de repeticiones en la salida.
5. Añade muestreo `top_p` (nucleus) junto a `top_k`. Comprobación de dos líneas: la suma de las probabilidades de los tokens conservados debe superar `top_p`.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|------------------------|
| Weight tying | "Tied embeddings" | La cabeza del LM y el embedding de tokens comparten el mismo tensor de parámetros; ahorra vocabulario por d_model parámetros y coincide con la referencia de GPT-2 |
| Embedding de posiciones | "Posiciones aprendidas" | Una tabla separada de forma (longitud de contexto, d_model) que se suma a los vectores de tokens; se aprende de extremo a extremo |
| Contexto con ventana deslizante | "Límite de contexto" | Cuando el prompt más los tokens generados superan la longitud de contexto, se descartan los tokens más antiguos para que la ventana activa quepa |
| Muestreo top-k | "Truncamiento a K" | Conservar los K logits con los valores más altos, enmascarar el resto a menos infinito y aplicar softmax sobre lo que queda |
| Temperatura | "Temperatura de muestreo" | Dividir los logits entre T antes del softmax; T menor que 1 afila la distribución, T igual a 1 mantiene la distribución natural, T mayor que 1 la aplana |

## Lecturas adicionales

- Fase 19, lección 34, para el bloque que este modelo apila.
- Fase 19, lección 36, para el bucle de entrenamiento que entrena este modelo con la pérdida de entropía cruzada.
- Fase 19, lección 37, para cargar los pesos preentrenados de GPT-2 en esta arquitectura exacta.
- Fase 7, lección 07 (modelado de lenguaje causal con GPT), para la matemática de la predicción del siguiente token.
- Fase 10, lección 04 (preentrenamiento de un mini GPT), para el procedimiento de entrenamiento original sobre la misma arquitectura.