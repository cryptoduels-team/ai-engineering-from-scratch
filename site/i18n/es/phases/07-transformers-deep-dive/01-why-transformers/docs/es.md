# Por qué Transformers — los problemas de las RNN

> Las RNN procesan los tokens de uno en uno. Los Transformers procesan todos los tokens a la vez. Esa única apuesta arquitectónica cambió todas las curvas de escalado del aprendizaje profundo después de 2017.

**Tipo:** Aprender
**Lenguajes:** Python
**Prerrequisitos:** Fase 3 (Núcleo de Aprendizaje Profundo), Fase 5 · 09 (Sequence-to-Sequence), Fase 5 · 10 (Mecanismo de Atención)
**Tiempo:** ~45 minutos

## El problema

Antes de 2017, todos los modelos de secuencia de vanguardia del planeta — lenguaje, traducción, voz — eran redes neuronales recurrentes. Las LSTM y las GRU ganaron los benchmarks de traducción equivalentes a ImageNet durante media década. Eran la única herramienta disponible.

Tenían tres debilidades fatales. El cómputo secuencial significaba que no se podía paralelizar a lo largo del eje temporal: el token `t+1` necesita el estado oculto del token `t`. Una secuencia de 1.024 tokens significaba 1.024 pasos en serie sobre una GPU capaz de hacer 1.000.000 de operaciones en coma flotante por ciclo. El tiempo wall-clock de entrenamiento escalaba linealmente con la longitud de la secuencia en un hardware diseñado para el paralelismo.

El desvanecimiento de gradientes significaba que la información de 50 tokens atrás ya estaba comprimida tras pasar por 50 no linealidades. Las unidades recurrentes con puertas (LSTM, GRU) suavizaban el aplastamiento pero nunca lo eliminaban. Las dependencias de largo alcance — "el libro que leí el verano pasado en un avión a Kioto era…" — fallaban de forma rutinaria.

Los estados ocultos de anchura fija significaban que el codificador comprimía toda la secuencia fuente en un único vector antes de que el decodificador viera nada. No importa si la fuente tiene 5 tokens o 500; el cuello de botella tiene la misma forma.

El artículo de 2017 "Attention Is All You Need" propuso algo radical: abandonar la recurrencia por completo. Dejar que cada posición atienda a todas las demás en paralelo. Entrenar con una sola multiplicación de matrices grande en lugar de 1.024 secuenciales.

Para 2026 el resultado domina todas las modalidades. Lenguaje (GPT-5, Claude 4, Llama 4), visión (ViT, DINOv2, SAM 3), audio (Whisper), biología (AlphaFold 3), robótica (RT-2). Mismo bloque, entradas distintas.

## El concepto

![Cálculo secuencial de una RNN frente a atención paralela de un transformer](../assets/rnn-vs-transformer.svg)

**La recurrencia como cuello de botella.** Una RNN calcula $h_t = f(h_{t-1}, x_t)$. Cada paso depende del anterior. No se puede calcular $h_5$ antes que $h_4$. En las GPU modernas con 10.000+ núcleos paralelos, esto desperdicia el 99% del silicio en una secuencia larga.

**La atención como broadcast.** La autoatención calcula `output_i = sum_j(a_ij * v_j)` para cada par $(i, j)$ simultáneamente. Toda la matriz de atención N×N se llena en un único matmul por lotes. Ningún paso depende de otro. A las GPU les encanta.

**La aceleración no es una constante.** Es la diferencia entre una profundidad en serie $O(N)$ y una profundidad en serie $O(1)$. En la práctica, los transformers entrenan 5–10× más rápido por época en hardware equivalente con N=512, y la brecha se amplía con la longitud de la secuencia hasta que chocas con el muro de memoria $O(N^2)$ de la atención (que Flash Attention solucionó más tarde — véase la Lección 12).

**Lo que cuestan los transformers.** La memoria de la atención escala como $O(N^2)$. Para un contexto de 2K, bien. Para un contexto de 128K, necesitas ventanas deslizantes, extrapolación RoPE, tiling de Flash Attention o variantes de atención lineal. La recurrencia era $O(N)$ tanto en tiempo como en memoria; los transformers intercambian tiempo por memoria y luego recuperan el tiempo gracias al paralelismo.

**El cambio de sesgo inductivo.** Las RNN asumen localidad y recencia. Los transformers no asumen nada — cada par es candidato para la atención. Por eso los transformers necesitan más datos para entrenar bien, pero escalan más lejos una vez que los tienen. Chinchilla (2022) lo formalizó: con suficientes tokens, un transformer siempre supera a una RNN de igual número de parámetros.

```figure
rnn-vs-parallel
```

## Constrúyelo

Aquí no hay ninguna red neuronal — simulamos numéricamente el cuello de botella central para que sientas la brecha en tu portátil.

### Paso 1: medir la profundidad en serie

Véase `code/main.py`. Construimos dos funciones. Una codifica una secuencia como una cadena de sumas (en serie, como una RNN). Otra la codifica como una reducción paralela (broadcast, como la atención). Misma matemática, distinto grafo de dependencias.

```python
def rnn_style(xs):
    h = 0.0
    for x in xs:
        h = 0.9 * h + x   # no se puede paralelizar: h depende del valor anterior de h
    return h

def attention_style(xs):
    return sum(xs) / len(xs)  # cada x es independiente
```

Cronometramos ambas en secuencias de hasta 100.000 elementos. La versión RNN es $O(N)$ y un único pipeline de CPU. Incluso en Python puro, la reducción estilo atención lo supera con longitudes ≥ 1.000, porque el `sum()` de Python está implementado en C e itera sin sobrecarga de intérprete por paso.

### Paso 2: contar las operaciones teóricas

Ambos algoritmos hacen N sumas. La diferencia es la *profundidad de dependencias*: cuántas operaciones deben ocurrir secuencialmente antes de que pueda comenzar la siguiente. Profundidad RNN = N. Profundidad de atención = log(N) con una reducción en árbol, o 1 con un escaneo paralelo. La profundidad, no el recuento de operaciones, decide el tiempo de GPU.

### Paso 3: escalado empírico en secuencias largas

Imprimimos una tabla de tiempos que hace visible la brecha $O(N)$. En un portátil Mac de 2026, las secuencias de menos de 1.000 elementos son demasiado rápidas para medir. Las secuencias de 100.000 muestran un escaneo lineal limpio. Escala eso a un transformer de 16.384 tokens con el equivalente a una LSTM de 12 capas y verás por qué el tiempo wall-clock de entrenamiento era un bloqueo en 2016.

## Úsalo

Cuándo conviene seguir eligiendo una RNN en 2026:

| Situación | Elección |
|-----------|------|
| Inferencia en streaming, un token a la vez, memoria constante | RNN o modelo de espacio de estados (Mamba, RWKV) |
| Secuencias muy largas (>1M de tokens) donde la memoria de la atención explota | Atención lineal, Mamba 2, Hyena |
| Dispositivo edge sin acelerador de matmul | Una RNN depthwise-separable sigue ganando en FLOPs/vatio |
| Cualquier otra cosa (entrenamiento, inferencia por lotes, contexto de hasta 128K) | Transformer |

Los modelos de espacio de estados (SSM) como Mamba son esencialmente RNN con una parametrización estructurada que les da lo mejor de ambos mundos: memoria de escaneo $O(N)$, entrenamiento paralelo mediante selective scan. Recuperan el 90% de la calidad de un transformer con mejor escalado en contextos largos. En 2026 la mayoría de los laboratorios punteros entrenan modelos híbridos SSM+transformer (p. ej. Jamba, Samba) — la recurrencia no está muerta, es un componente.

## Lánzalo

Véase `outputs/skill-architecture-picker.md`. La skill elige una arquitectura para un nuevo problema de secuencia dadas las restricciones de longitud, rendimiento y presupuesto de entrenamiento. Debe negarse siempre a recomendar una RNN pura para entrenamientos de más de 1B de tokens sin declarar el trade-off.

## Ejercicios

1. **Fácil.** Toma `rnn_style` de `code/main.py` y sustituye el estado oculto escalar por un vector de estados ocultos de longitud 64. Vuelve a medir. ¿Cuánto crece la sobrecarga en serie con la dimensión del estado oculto?
2. **Medio.** Implementa una suma de prefijos paralela (Hillis-Steele scan) en Python puro. Verifica que produce la misma salida numérica que un escaneo en serie en longitud 1024. Cuenta la profundidad.
3. **Difícil.** Lleva la reducción estilo atención a PyTorch en GPU. Mide el tiempo de ambos mientras barres la longitud de la secuencia de 64 a 65.536. Grafica y explica la forma de la curva.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|-----------------------|
| Recurrencia | "Las RNN son secuenciales" | Cómputo en el que el paso `t` depende del paso `t-1`, lo que fuerza la ejecución en serie a lo largo del eje temporal. |
| Profundidad en serie | "Cuán profundo es el grafo" | La cadena más larga de operaciones dependientes; acota el tiempo wall-clock incluso con hardware infinito. |
| Atención | "Dejar que los tokens se miren entre sí" | Suma ponderada $\sum_j a_{ij} v_j$ donde $a_{ij}$ proviene de una puntuación de similitud entre las posiciones $i$ y $j$. |
| Ventana de contexto | "Cuánto ve el modelo" | Número de posiciones que una capa de atención puede aceptar como entrada; el coste de memoria cuadrático escala aquí. |
| Sesgo inductivo | "Supuestos integrados en la arquitectura" | Un prior sobre cómo son los datos; las CNN asumen invarianza traslacional, las RNN asumen recencia. |
| Modelo de espacio de estados | "Una RNN con álgebra detrás" | Recurrencia parametrizada para entrenamiento paralelo mediante matrices de espacio de estados estructuradas. |
| Cuello de botella cuadrático | "Por qué el contexto cuesta tanto" | La memoria de atención = $O(N^2)$ en la longitud de la secuencia; Flash Attention oculta las constantes, no el escalado. |

## Lecturas adicionales

- [Vaswani et al. (2017). Attention Is All You Need](https://arxiv.org/abs/1706.03762) — el artículo que mató la recurrencia en la NLP convencional.
- [Bahdanau, Cho, Bengio (2014). Neural MT by Jointly Learning to Align and Translate](https://arxiv.org/abs/1409.0473) — donde nació la atención, acoplada a una RNN.
- [Hochreiter, Schmidhuber (1997). Long Short-Term Memory](https://www.bioinf.jku.at/publications/older/2604.pdf) — el artículo original de la LSTM, para dejar constancia.
- [Gu, Dao (2023). Mamba: Linear-Time Sequence Modeling with Selective State Spaces](https://arxiv.org/abs/2312.00752) — la respuesta recurrente moderna a los transformers.