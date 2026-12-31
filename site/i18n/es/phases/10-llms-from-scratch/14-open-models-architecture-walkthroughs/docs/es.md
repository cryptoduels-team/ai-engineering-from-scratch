# Modelos abiertos: recorrido por las arquitecturas

> En la Lección 04 construiste un GPT-2 Small desde cero. Los modelos abiertos de frontera en 2026 son la misma familia con cinco o seis cambios concretos. RMSNorm en lugar de LayerNorm. SwiGLU en lugar de GELU. RoPE en lugar de posiciones aprendidas. GQA o MLA en lugar de MHA completo. Mixture-of-Experts a gran escala. Las matemáticas que ya conoces cubren el 95% de ellos. Esta lección lee Llama 3, DeepSeek-V3, Mixtral, Qwen y Gemma lado a lado y señala la línea exacta en la que cada arquitectura diverge.

**Tipo:** Aprender
**Lenguajes:** Python (stdlib), Rust
**Prerrequisitos:** Fase 10, Lecciones 04, 05, 12 (Pre-entrenamiento, Escalado, Inferencia)
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Leer el config.json de Llama 3, Mistral, Mixtral, Gemma 2, Qwen 2.5 y DeepSeek-V3 y explicar cada campo
- Nombrar el cambio arquitectónico concreto que hizo cada modelo respecto a GPT-2 Small y justificarlo desde primeros principios
- Calcular el número de parámetros, el tamaño del caché KV y la memoria de activaciones de cualquier modelo abierto solo a partir de su config
- Elegir el modelo abierto adecuado para un objetivo de despliegue dadas las restricciones de latencia, memoria y capacidad

## El problema

En la Lección 04 escribiste 350 líneas de numpy y obtuviste un modelo con la forma de GPT-2. Llama 3 405B tiene un informe técnico de 200 páginas. Tu instinto te dice que son bestias distintas. No lo son. Las 200 páginas describen el mismo objeto con cinco o seis modificaciones bien motivadas, más mil detalles de implementación sobre escalado. El esqueleto -- embeddings, bloques transformer, atención, MLP, norma, cabeza -- queda sin cambios.

Esta lección es un diff. Para cada familia importante de modelos abiertos, listamos exactamente qué cambió respecto a GPT-2, por qué y cuánto costó. Cuando termines, podrás leer una model card nueva y traducirla mentalmente de vuelta a la línea base de GPT-2.

La recompensa práctica es que cuando Meta lance Llama 5 o DeepSeek lance V4, no necesitarás un modelo mental nuevo. Mirarás el config, verás cuáles de las palancas conocidas se movieron y sabrás cuáles son las implicaciones posteriores. Las arquitecturas de 2026 son una caja de herramientas finita. Cada modelo nuevo escoge un subconjunto distinto.

## El concepto

### El núcleo invariante

Todos los modelos abiertos autorregresivos comparten:

- Matriz de embeddings de tokens (vocab_size x hidden_dim).
- Pila de N bloques decodificadores: norma, autoatención, residual, norma, MLP, residual.
- Norma final y cabeza lineal que proyecta a vocab_size (a menudo con los pesos compartidos con los embeddings).
- Máscara causal, pérdida de entropía cruzada del siguiente token.

Esa es la forma. El resto son palancas.

### Las seis palancas que realmente se mueven

En todos los modelos abiertos de frontera de 2024 a 2026, las mismas seis decisiones de diseño se eligen una y otra vez:

1. **Normalización.** LayerNorm -> RMSNorm.
2. **Codificación posicional.** Absoluta aprendida -> RoPE (más variantes: YaRN, NTK).
3. **Activación.** GELU -> SwiGLU (o GeGLU).
4. **Compartición de cabezas de atención.** MHA -> GQA -> MQA -> MLA.
5. **MLP denso vs disperso.** Denso -> Mixture-of-Experts.
6. **Colocación del pre-norm.** El pre-norm se queda. El post-norm desapareció.

Todo lo demás (calendario de tasa de aprendizaje, mezcla de datos, tamaño de batch, longitud de contexto) vive en el config de entrenamiento, no en la arquitectura. Seis palancas.

### Palanca 1: RMSNorm

LayerNorm resta la media, divide por la desviación estándar, escala y desplaza. RMSNorm conserva solo el escalado:

```math
\mathop{\mathrm{RMSNorm}}(x) = \frac{x}{\sqrt{\mathop{\mathrm{mean}}(x^2) + \epsilon}} \cdot \gamma
```

Sin resta de media. Sin sesgo. Un matmul menos por token. Zhang y Sennrich (2019) argumentaron que igualaba a LayerNorm en traducción automática siendo un 10% más rápido. Todos los modelos abiertos modernos lo usan.

Costo: ninguno. Beneficio: una pequeña ganancia de rendimiento y un código más simple.

### Palanca 2: RoPE

Los embeddings de posición aprendidos eran una tabla de búsqueda de 1024 entradas en GPT-2. El contexto 1025 se sale del final de la tabla. Los modelos no pueden extrapolar más allá de su longitud de entrenamiento.

Rotary Position Embedding (RoPE, Su et al. 2021) inyecta la posición rotando cada vector Q y K en pares antes del producto punto de la atención. El ángulo de rotación es una función determinista de la posición, así que no hay nada aprendido y nada que se agote. Con trucos de escalado (interpolación NTK-aware, YaRN), un modelo entrenado con 8k de contexto puede estirarse a 128k en inferencia con una pérdida modesta de exactitud.

```
q_rotated = rotate(q, angle(pos))
k_rotated = rotate(k, angle(pos))
score = q_rotated . k_rotated
```

Todos los Llama, Mistral, Qwen, DeepSeek y Gemma usan RoPE. Gemma 2 usa un esquema híbrido (RoPE en la mayoría de las capas, atención local con ventana deslizante en otras).

### Palanca 3: SwiGLU

El MLP de GPT-2 es `x -> gelu(xW1 + b1) -> (...)W2 + b2`. SwiGLU (Shazeer 2020) reemplaza la activación por un producto con compuerta:

```math
\mathop{\mathrm{SwiGLU}}(x) = (xW_1) \cdot \mathop{\mathrm{sigmoid}}(xW_1) \cdot xV
```

Dos proyecciones en paralelo en lugar de una, combinadas mediante la activación Swish. Empíricamente más fuerte en perplejidad por parámetro. Llama 2 lo adoptó y todos lo siguieron. El tamaño oculto del MLP se fija habitualmente de modo que el número total de parámetros coincida con el del MLP denso original: si GPT-2 usaba `ff_dim = 4 * hidden`, SwiGLU usa `ff_dim = (2/3) * 4 * hidden = 8/3 * hidden`.

### Palanca 4: compartición de cabezas de atención

GPT-2 usaba **Multi-Head Attention (MHA)**: cada cabeza tiene su propia proyección Q, K, V.

**Multi-Query Attention (MQA, Shazeer 2019)** comparte un solo K y un solo V entre todas las cabezas. Reduce el caché KV en un factor num_heads, lo que supone una reducción de 12x a 32x en un modelo típico. La exactitud baja ligeramente en los benchmarks difíciles.

**Grouped-Query Attention (GQA, Ainslie et al. 2023)** es el punto intermedio: $G$ grupos de cabezas Q comparten un K y un V. Llama 3 8B usa GQA con 32 cabezas Q y 8 cabezas KV ($G=8$), así que el caché KV se reduce 4x frente al MHA completo.

**Multi-Head Latent Attention (MLA, DeepSeek 2024)** comprime K y V en un latente compartido de bajo rango y los proyecta de vuelta por cabeza. Reduce aún más el caché KV preservando la expresividad por cabeza. DeepSeek-V2 y V3 dependen de esto para su rendimiento de contexto largo.

| Esquema | Cabezas KV | Caché KV | Exactitud |
|---------|-----------|----------|-----------|
| MHA    | num_heads | completo | la mejor |
| GQA    | num_groups (G < num_heads) | reducción de num_heads / G | casi MHA |
| MQA    | 1 | reducción de num_heads | pequeña pérdida |
| MLA    | latente, descompresión por cabeza | menor que MQA | casi MHA |

Para cualquier modelo por encima de ~13B parámetros, GQA o MLA es prácticamente obligatorio. MHA completo a gran escala es un desastre para el caché KV.

### Palanca 5: Mixture of Experts

Un MLP denso activa todos sus parámetros para cada token. Un MLP MoE tiene K expertos por bloque y un router que elige los expertos top-k por token (típicamente top-2). Solo los pesos de esos expertos ven un pase hacia adelante para ese token.

```
router_logits = xW_r
indices, weights = top_k(router_logits, k=2)
output = sum_i weights[i] * expert[indices[i]](x)
```

El atractivo: puedes tener 64 expertos de 7B cada uno (de modo que el total de parámetros es enorme) mientras solo ejecutas 2 de ellos por token (así el cómputo por token coincide con el de un modelo denso de 7B). Mixtral 8x7B tiene 47B de parámetros totales pero solo activa 13B por token. DeepSeek-V3 tiene 671B de parámetros totales pero solo activa 37B por token.

```mermaid
graph LR
    I["Estado oculto del token"] --> R["Router\n(lineal -> softmax)"]
    R --> T["Selección top-k"]
    T --> E1["Experto 1\n(MLP)"]
    T --> E2["Experto 2\n(MLP)"]
    T --> EN["Experto 64\n(MLP, sin usar)"]
    E1 --> S["Suma ponderada"]
    E2 --> S
    S --> O["Salida"]

    style EN fill:#eeeeee,stroke:#999,color:#999
    style E1 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style E2 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style R fill:#1a1a2e,stroke:#e94560,color:#fff
```

Pros: el mismo cómputo, más parámetros, mayor capacidad. Contras: la memoria de los expertos sigue teniendo que vivir en algún sitio (así que servir necesita más VRAM que un equivalente denso), balancear la carga del router es difícil, y hacer un ajuste fino del router durante el alineamiento es un área de investigación en sí misma.

### Palanca 6: el pre-norm se queda

El transformer original aplicaba layer norm después de cada subcapa. Todos los modelos abiertos desde GPT-2 la ponen *antes* de cada subcapa. Pre-norm es estrictamente más fácil de entrenar en profundidad. Nada que discutir.

### Diff modelo por modelo

Aquí está la tabla que hace todo esto concreto.

| Modelo | Año | Parámetros totales | Parámetros activos | Norma | Activación | Posición | Atención | MoE | Contexto |
|-------|------|-------------|---------------|------|-----------|----------|-----------|-----|---------|
| GPT-2 Small | 2019 | 124M | 124M | LayerNorm | GELU | Aprendida | MHA (12 cabezas) | no | 1k |
| Llama 3 8B | 2024 | 8B | 8B | RMSNorm | SwiGLU | RoPE | GQA (32/8) | no | 128k |
| Llama 3 70B | 2024 | 70B | 70B | RMSNorm | SwiGLU | RoPE | GQA (64/8) | no | 128k |
| Llama 3 405B | 2024 | 405B | 405B | RMSNorm | SwiGLU | RoPE | GQA (128/16) | no | 128k |
| Mistral 7B | 2023 | 7.2B | 7.2B | RMSNorm | SwiGLU | RoPE | GQA | no | 32k |
| Mixtral 8x7B | 2023 | 47B | 13B | RMSNorm | SwiGLU | RoPE | GQA | sí (8 expertos, top-2) | 32k |
| Gemma 2 9B | 2024 | 9B | 9B | RMSNorm (pre+post) | GeGLU | RoPE + ventana deslizante | GQA | no | 8k |
| Qwen 2.5 72B | 2024 | 72B | 72B | RMSNorm | SwiGLU | RoPE (YaRN) | GQA (64/8) | no | 128k |
| DeepSeek V2 236B | 2024 | 236B | 21B | RMSNorm | SwiGLU | RoPE | MLA | sí (160 expertos, top-6) | 128k |
| DeepSeek V3 | 2024 | 671B | 37B | RMSNorm | SwiGLU | RoPE | MLA | sí (256 expertos, top-8) | 128k |
| Spark-X2.5 4B | 2026 | 4.1B | 4.1B | RMSNorm | GeGLU | RoPE + ventana deslizante (3:1) | GQA (16/4), salida con compuerta | no | 1M |

Examina las columnas. RMSNorm es universal. SwiGLU o su prima GeGLU es universal. RoPE es universal. GQA es universal por encima de 7B excepto cuando la reemplaza MLA. MoE es el diferenciador en la gama alta.

### Leer un config.json

Config de Llama 3 8B:

```
{
  "hidden_size": 4096,
  "intermediate_size": 14336,
  "num_hidden_layers": 32,
  "num_attention_heads": 32,
  "num_key_value_heads": 8,
  "max_position_embeddings": 131072,
  "rope_theta": 500000.0,
  "rms_norm_eps": 1e-5,
  "vocab_size": 128256
}
```

Cada campo corresponde a algo que ya has implementado.
Los configs más recientes añaden unos pocos campos que cambian la aritmética, así que la calculadora
los lee cuando están presentes:

- `head_dim`: se fija explícitamente cuando no es `hidden_size / num_attention_heads`. Gemma 2 9B tiene hidden 3584 y 16 cabezas, pero `head_dim` 256, así que su proyección Q es 3584 x 4096, no cuadrada.
- `tie_word_embeddings`: si la cabeza LM reutiliza la matriz de embeddings. Llama 3 8B no comparte (tie), lo que significa 525M parámetros que te pierdes si cuentas el embedding solo una vez.
- `layer_types` y `sliding_window`: qué capas atienden a todo el contexto y cuáles solo a los últimos W tokens.

- `hidden_size`: dimensión de embedding.
- `intermediate_size`: tamaño oculto del MLP (3.5x hidden -- matemática de SwiGLU).
- `num_hidden_layers`: profundidad de la pila.
- `num_attention_heads`: cabezas Q.
- `num_key_value_heads`: cabezas KV (GQA).
- `max_position_embeddings`: longitud de contexto de entrenamiento.
- `rope_theta`: frecuencia base de RoPE. Meta la escaló del valor por defecto de 10k a 500k para la extrapolación de contexto largo.
- `rms_norm_eps`: estabilidad numérica.
- `vocab_size`: tokens.

Con solo estos campos calculas los parámetros totales, el caché KV y la memoria de activaciones pico. Véase `code/main.py` para las fórmulas exactas.

### Presupuesto de memoria de activaciones

Las activaciones dominan la memoria de entrenamiento por encima de unos pocos miles de millones de parámetros. La regla general para pre-entrenamiento (con gradient checkpointing):

```
activation_mem ~ batch_size * seq_len * hidden_size * num_layers * bytes_per_element
```

Para Llama 3 8B a batch 1, seq 8192, BF16, 32 capas, hidden 4096: unos 8 GB solo en activaciones con checkpointing, 40 GB sin él. Por eso importan flash-attention y ring-attention -- reescriben el cómputo de la atención para que las activaciones quepan.

### Presupuesto del caché KV

Para inferencia a contexto máximo:

```
kv_cache = 2 * num_layers * num_kv_heads * head_dim * max_seq_len * bytes_per_element
```

Llama 3 8B a contexto de 128k, BF16, head_dim = hidden / num_heads = 128: `2 * 32 * 8 * 128 * 131072 * 2 = 17.2 GB` por secuencia.

Los pesos del 8B son 16 GB en BF16. El caché KV de una sola secuencia de 128k es mayor que los pesos. Esa es la presión de memoria que impulsa la investigación en GQA, MLA y cuantización del caché KV.

La fórmula asume que cada capa cachea la secuencia completa. Una capa con ventana deslizante solo necesita los últimos W tokens, así que en los modelos híbridos la suma se hace capa por capa:

```
kv_cache = 2 * num_kv_heads * head_dim * bytes_per_element
           * (full_layers * max_seq_len + sliding_layers * min(W, max_seq_len))
```

Spark-X2.5 4B usa tres capas con ventana deslizante ($W = 512$) por cada capa de atención completa: 9 completas y 27 deslizantes de 36. A su contexto de 1M de tokens, eso son unos 38.7 GB (36 GiB) por secuencia en BF16. Si las 36 capas cachean el contexto completo serían 154.6 GB (144 GiB). Las capas completas cargan con casi todo el costo; por eso la proporción entre capas completas y deslizantes es el primer número que hay que leer en un modelo de contexto largo.

### Cuándo gana cada modelo

- **Una sola GPU de 80GB, sin MoE**: Llama 3 8B, Mistral 7B, Gemma 2 9B. Fáciles de servir, ecosistema de herramientas amplio.
- **Un solo nodo (8x80GB), gran capacidad**: Llama 3 70B, Qwen 2.5 72B. La mayor capacidad densa abierta.
- **La mayor capacidad abierta, aceptando la complejidad de MoE**: DeepSeek V3, Mixtral 8x22B. La mejor capacidad por FLOP activo.
- **Necesidades de contexto largo**: Llama 3 (128k con escalado de RoPE), DeepSeek (ventaja de MLA).
- **Servicio de baja latencia**: Gemma 2 9B (la ventana deslizante reduce el cómputo de contexto largo).
- **Contexto largo con presupuesto de memoria pequeño**: modelos híbridos con ventana deslizante como Spark-X2.5 4B, donde solo una cuarta parte de las capas paga el contexto completo.

```figure
rmsnorm-vs-layernorm
```

## Constrúyelo

El código de la lección es una calculadora. Dado cualquier config.json, imprime el número de parámetros por componente, el caché KV a contexto máximo, la proporción del MLP SwiGLU y un veredicto breve sobre la arquitectura (densa / GQA / MLA / MoE).

```python
config = {
    "hidden_size": 4096, "intermediate_size": 14336,
    "num_hidden_layers": 32, "num_attention_heads": 32,
    "num_key_value_heads": 8, "vocab_size": 128256,
    "max_position_embeddings": 131072,
}
```

El script recorre la arquitectura campo por campo, calcula los recuentos de parámetros de los embeddings, la atención (con la reducción de GQA y un `head_dim` explícito cuando el config define uno), el MLP (con expansión SwiGLU o GeGLU), las layernorms y la cabeza LM cuando no está compartida con el embedding. Luego calcula el caché KV a la longitud de contexto indicada, capa por capa, de modo que las capas con ventana deslizante quedan limitadas a su ventana, e imprime un resumen.

Para los modelos densos, los totales coinciden exactamente con los recuentos de parámetros publicados: Llama 3 8B da 8,030,261,248, Gemma 2 9B da 9,241,705,984 y Spark-X2.5 4B da 4,112,079,360. Qwen 2.5 72B se desvía en 819,200, que es el Ejercicio 1.

Consulta `code/main.py` para la implementación.

## Úsalo

Ejecuta la calculadora sobre los configs de Llama 3 8B, Mistral 7B, Mixtral 8x7B y DeepSeek V3 incluidos en el script. Compara los desgloses de parámetros. Fíjate en que los modelos MoE tienen un total de parámetros que eclipsa al de los modelos densos, pero un conteo de parámetros activos que suele ser menor. Fíjate en que el caché KV de DeepSeek V3 es más pequeño que el de Llama 3 405B pese a tener más parámetros totales -- eso es MLA en acción.

Después compara Gemma 2 9B y Spark-X2.5 4B. Para ambos, el script imprime el caché KV que realmente necesita y el que necesitaría si cada capa fuera de atención completa. Gemma 2 alterna 1:1 con un contexto de 8k, así que el ahorro es modesto. Spark-X2.5 va 3:1 con una ventana de 512 tokens a 1M, así que el ahorro es 4x.

Luego introduce el config de cualquier modelo que tengas localmente, lee el resumen y decide si cabe en tu GPU.

## Publícalo

Esta lección produce `outputs/skill-open-model-picker.md`. Dado un objetivo de despliegue (tipo de GPU, VRAM, longitud de contexto, presupuesto de latencia) y un perfil de tarea (chat, código, razonamiento, contexto largo), recomienda un modelo abierto, un esquema de cuantización de la Lección 11 y una pila de inferencia de la Lección 12, con un razonamiento explícito sobre las seis palancas arquitectónicas.

## Ejercicios

1. Lee el config de Qwen 2.5 72B desde HuggingFace. Calcula los parámetros totales desde cero. Compara con el valor reportado por HF e identifica de dónde proviene cualquier delta (redondeo de la dimensión de cabeza, factor de compartición KV, etc.).

2. DeepSeek V3 usa 256 expertos con enrutamiento top-8. Calcula la proporción de expertos activados respecto al total y compárala con el top-2 de 8 de Mixtral 8x7B. ¿Qué implica el paso de disperso (25%) a un disperso más denso (3%) sobre la capacidad por FLOP?

3. Calcula el caché KV de Llama 3 405B a contexto de 128k en FP8 y BF16. En FP8 es la mitad del número en BF16. ¿Cuántas secuencias en paralelo puedes servir en un solo nodo 8xH100 (80GB cada una = 640GB en total, menos la memoria de los pesos)?

4. Gemma 2 alterna capas de atención completa y de atención con ventana deslizante. Escribe la matemática del caché KV cuando la mitad de las capas usan una ventana deslizante de 4096 tokens en lugar del contexto completo. ¿Cuánta memoria se ahorra a un contexto total de 8k?

5. Encuentra un modelo abierto de frontera reciente que se haya lanzado después de que esta lección se escribiera. Identifica cuáles de las seis palancas escogió y si introdujo una séptima palanca. El currículo parecerá desactualizado en cuanto salga una nueva arquitectura -- el objetivo es actualizar tu tabla sin reconstruir tu modelo mental.

## Términos clave

| Término | Lo que dice la gente | Lo que en realidad significa |
|------|----------------|----------------------|
| RMSNorm | "LayerNorm sin la media" | Normaliza solo por la raíz de la media cuadrática, con una escala aprendida — más barato y comparable a LayerNorm |
| RoPE | "Posiciones rotatorias" | Rota cada vector Q y K en pares 2D por un ángulo que depende de la posición — extrapola más allá de la longitud de entrenamiento con trucos de escalado |
| SwiGLU | "La nueva activación del MLP" | Unidad lineal con compuerta usando Swish: `(xW1) * sigmoid(xW1) * xV` — estándar en todos los modelos abiertos de 2024 en adelante |
| GQA | "Atención de punto intermedio" | Grouped-Query Attention: G grupos de cabezas Q comparten una cabeza K y una V — reduce el caché KV sin la penalización de exactitud de MQA |
| MLA | "La atención de DeepSeek" | Multi-Head Latent Attention: comprime K/V en un latente compartido de bajo rango y descomprime por cabeza — el caché KV más pequeño para modelos grandes |
| MoE | "Expertos dispersos" | Mixture of Experts: N MLPs por bloque, el router elige top-k por token — parámetros totales enormes, parámetros activos pequeños |
| Top-k routing | "Eligir k expertos por token" | El router calcula una puntuación por experto y activa los k más altos — un k típico va de 2 (Mixtral) a 8 (DeepSeek) |
| YaRN | "Estirar RoPE" | Otra extensión más de RoPE — interpola los ángulos rotatorios para extender el contexto de 8k a 128k+ en tiempo de inferencia |
| Sliding-window attention | "No atender a todo" | Cada token solo atiende a los últimos $W$ tokens — limita el costo de atención a $O(W)$ por token, usado en Gemma 2 y en las primeras versiones de Mistral |
| Active params | "Lo que corre por token" | Para modelos MoE, el número de parámetros que ve un pase hacia adelante por token (mucho menor que el total de parámetros) — gobierna los FLOPs por token |

## Lecturas adicionales

- [Dubey et al., 2024 -- "The Llama 3 Herd of Models"](https://arxiv.org/abs/2407.21783) -- la referencia arquitectónica y de entrenamiento de la familia densa Llama 3
- [DeepSeek-AI, 2024 -- "DeepSeek-V3 Technical Report"](https://arxiv.org/abs/2412.19437) -- MLA más balanceo de carga auxiliary-loss-free más el MoE de 671B
- [Jiang et al., 2024 -- "Mixtral of Experts"](https://arxiv.org/abs/2401.04088) -- el artículo canónico del modelo abierto MoE
- [Su et al., 2021 -- "RoFormer: Enhanced Transformer with Rotary Position Embedding"](https://arxiv.org/abs/2104.09864) -- el artículo de RoPE
- [Shazeer, 2020 -- "GLU Variants Improve Transformer"](https://arxiv.org/abs/2002.05202) -- SwiGLU, GeGLU y compañía
- [Ainslie et al., 2023 -- "GQA: Training Generalized Multi-Query Transformer Models"](https://arxiv.org/abs/2305.13245) -- el artículo de GQA
- [Gemma 2 Team, 2024 -- "Gemma 2: Improving Open Language Models at a Practical Size"](https://arxiv.org/abs/2408.00118) -- atención híbrida completa+deslizante, pre+post-norm
- [Qwen Team, 2024 -- "Qwen 2.5 Technical Report"](https://arxiv.org/abs/2412.15115) -- extensión de contexto con YaRN y recetas de entrenamiento de contexto largo