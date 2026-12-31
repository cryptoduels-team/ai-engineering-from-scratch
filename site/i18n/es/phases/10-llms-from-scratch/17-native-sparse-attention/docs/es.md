# Native Sparse Attention (DeepSeek NSA)

> Con 64k tokens, la atención consume el 70-80% de la latencia de decodificación. Todos los laboratorios de modelos abiertos tienen un plan para solucionarlo. La NSA de DeepSeek (mejor artículo de ACL 2025) es la que se impuso: tres ramas de atención en paralelo — tokens comprimidos de grano grueso, tokens de grano fino retenidos selectivamente y ventanas deslizantes para el contexto local — combinadas mediante una puerta aprendida. Está alineada con el hardware (amigable con los kernels), es entrenable de forma nativa (funciona en el preentrenamiento, no se añade a posteriori en la inferencia) y en decodificaciones de 64k corre más rápido que FlashAttention mientras iguala o supera la calidad de la atención completa. Esta lección construye las tres ramas de extremo a extremo y muestra por qué la dispersión es diferenciable de extremo a extremo.

**Tipo:** Construir
**Lenguajes:** Python (stdlib), Rust
**Prerrequisitos:** Fase 7 · 12 (caché KV, flash-attention), Fase 7 · 15 (variantes de atención), Fase 10 · 16 (atención diferencial)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Enunciar las tres ramas de atención de NSA y qué captura cada una.
- Explicar por qué NSA es «entrenable de forma nativa» mientras los métodos anteriores de atención dispersa eran solo de inferencia.
- Calcular el ahorro de cómputo en atención de NSA frente a la atención completa a contexto de 64k, en función del tamaño de bloque de compresión y del top-k de selección.
- Implementar la combinación de las tres ramas en Python de biblioteca estándar sobre una secuencia sintética corta y verificar que los pesos de la puerta se comportan.

## El problema

La atención completa a longitud de secuencia N cuesta `O(N^2)` en tiempo y `O(N)` de caché KV por capa. Con 64k tokens, las cifras de cómputo y de ancho de banda de memoria son catastróficas. La estimación teórica medida del artículo de NSA: la atención representa el 70-80% de la latencia total de decodificación a 64k. Todo lo que viene después — TTFT, tokens/seg, costo por millón de tokens — está dominado por el costo de la atención.

La atención dispersa es la respuesta obvia. Los intentos previos caen en dos categorías. La dispersión de patrón fijo (ventana deslizante, a saltos, local por bloques) descarta información y falla en las tareas de recuperación de largo alcance. La dispersión en tiempo de inferencia (poda del caché KV, H2O, StreamingLLM) se aplica a un modelo preentrenado con atención densa y solo recupera una fracción de la aceleración potencial, porque al modelo nunca se le pidió enrutar la información a través del patrón disperso.

Native Sparse Attention (Yuan et al., DeepSeek + PKU + UW, mejor artículo de ACL 2025, arXiv:2502.11089) hace ambas cosas: un patrón de dispersión que el modelo aprende durante el preentrenamiento, implementado como un algoritmo alineado con los kernels que realmente entrega el ahorro de cómputo en la inferencia. Dentro de dos años, NSA o un descendiente directo será la atención por defecto en todos los modelos frontera de contexto largo.

## El concepto

### Tres ramas en paralelo

Para cada consulta, NSA ejecuta la atención tres veces, contra tres vistas distintas del caché KV:

1. **Rama comprimida.** Los tokens se agrupan en bloques de tamaño `l` (típicamente 32 o 64). Cada bloque se comprime en un único token de resumen mediante un pequeño MLP aprendido. La consulta atiende sobre estos tokens comprimidos, obteniendo una vista de grano grueso de toda la secuencia.

2. **Rama seleccionada.** Usando las puntuaciones de atención de la rama comprimida, se identifican los bloques top-k más relevantes para la consulta actual. Se leen los tokens de grano fino (sin comprimir) de esos bloques y la consulta atiende sobre todos ellos. Piensa en la atención de la rama comprimida como la señal de enrutamiento de la selección.

3. **Rama de ventana deslizante.** La consulta atiende a los `W` tokens más recientes (típicamente 512) para el contexto local. Esta rama captura los patrones de corto alcance con mucha estructura (sintaxis, correferencia local) que las otras dos podrían pasar por alto.

Las salidas de las tres ramas se combinan mediante una puerta aprendida por posición:

```math
\text{out} = g_{\text{cmp}} \cdot \text{out}_{\text{cmp}} + g_{\text{sel}} \cdot \text{out}_{\text{sel}} + g_{\text{win}} \cdot \text{out}_{\text{win}}
```

`g_cmp, g_sel, g_win` son pesos de puerta que provienen de un pequeño MLP aplicado a la consulta. No tienen que sumar 1 — pueden ponderar las ramas de forma independiente.

### Por qué esto es «entrenable de forma nativa»

El paso de selección (bloques top-k) es discreto. Las operaciones discretas rompen el flujo de gradientes. Los trabajos previos de atención dispersa, o bien omitían la retropropagación a través de la selección (limitando el entrenamiento), o bien usaban relajaciones continuas que no daban una dispersión real en la inferencia.

NSA esquiva este problema: la atención de la rama comprimida ES una atención diferenciable de grano grueso sobre toda la secuencia. La operación top-k simplemente reutiliza las puntuaciones de atención más altas de la rama comprimida para decidir qué bloques de grano fino cargar. Los gradientes llegan a las puntuaciones de la rama comprimida a través de la propia salida de esa rama, no a través de la elección de bloques. Dentro de los bloques elegidos, la atención sobre las claves y los valores seleccionados es atención ordinaria, así que su contribución a la salida final también es diferenciable. La elección del índice `top_k` en sí no recibe gradiente: solo controla qué bloques se cargan de memoria.

Por eso NSA puede usarse en el preentrenamiento de extremo a extremo. El modelo aprende a enrutar la información a través de las tres ramas en conjunto, produciendo un patrón disperso que en la inferencia realmente entrega la aceleración prometida.

### Kernel alineado con el hardware

El kernel de NSA está diseñado para las jerarquías de memoria de las GPU modernas. El kernel carga las consultas por grupos GQA (bucle externo), recupera los bloques KV dispersos correspondientes por grupo (bucle interno) y ejecuta la atención en SRAM. Como cada grupo de consultas ve los mismos bloques seleccionados (la selección es por grupo de consultas, no por cabeza de consulta), las cargas del KV se amortizan dentro del grupo. La intensidad aritmética se mantiene alta.

El artículo reporta kernels de Triton corriendo 9 veces más rápido que FlashAttention en decodificaciones de 64k, con un factor de aceleración que crece con la longitud de la secuencia. Se proporcionan los kernels tanto hacia adelante como hacia atrás.

### El presupuesto de cómputo

Sea `N` la longitud de la secuencia, `l` el tamaño de bloque de compresión, `k` el número top-k de la selección, `w` la ventana deslizante y `b` el tamaño del bloque seleccionado (típicamente igual a `l`).

- Rama comprimida: `O(N/l)` claves por consulta, es decir `O(N * N / l)` en total.
- Rama seleccionada: `O(k * b)` claves por consulta, es decir `O(N * k * b)`.
- Rama deslizante: `O(w)` claves por consulta, es decir `O(N * w)`.

Total: `O(N * (N/l + k*b + w))`.

Con `N = 64k, l = 64, k = 16, b = 64, w = 512`: el costo por consulta es `1000 + 1024 + 512 = 2536 keys`. La atención completa es `64000 keys`. Reducción de cómputo de 25x.

Con `N = 128k, l = 64, k = 16, b = 64, w = 512`: el costo por consulta es `2000 + 1024 + 512 = 3536 keys`. La atención completa es `128000 keys`. Reducción de 36x. El beneficio crece con la longitud de la secuencia, que es justamente el punto.

### Cómo se compara

| Método | Diferenciable | Aceleración real en inferencia | Recuperación de largo alcance |
|--------|---------------|----------------------|-------------------|
| Solo ventana deslizante | sí | sí | falla |
| A saltos (strided) / dispersa por bloques | sí | sí | parcial |
| Poda del caché KV (H2O, StreamingLLM) | N/A (en tiempo de inferencia) | sí | parcial |
| MoBA (Moonshot) | parcial | sí | buena |
| NSA | sí (de forma nativa) | sí (9x a 64k) | iguala la atención completa |

MoBA (Moonshot, arXiv:2502.13189) se publicó de forma simultánea y toma un enfoque similar de «tres es mejor que uno», aplicando el principio de MoE a los bloques de atención. NSA y MoBA son las dos arquitecturas que hay que conocer para el preentrenamiento de contexto largo en 2026.

```figure
sliding-window-attention
```

## Constrúyelo

`code/main.py` implementa las tres ramas sobre una secuencia sintética corta y muestra:

- El MLP de compresión (para claridad pedagógica se usa una línea base simple de promediado, mean-pool; el NSA real usa un MLP aprendido).
- La selección de bloques top-k guiada por las puntuaciones de la rama comprimida.
- La atención de ventana deslizante sobre los últimos `w` tokens.
- La combinación mediante la puerta.
- Un reporte del conteo de cómputo comparándolo con la atención completa.

### Paso 1: comprimir los tokens en bloques

```python
def compress(K, l):
    n = len(K)
    n_blocks = (n + l - 1) // l
    out = []
    for b in range(n_blocks):
        start, end = b * l, min((b + 1) * l, n)
        block = K[start:end]
        summary = [sum(row[d] for row in block) / len(block) for d in range(len(K[0]))]
        out.append(summary)
    return out
```

### Paso 2: atención de la rama comprimida

Ejecuta la atención softmax de la consulta contra las claves comprimidas. Las puntuaciones de la rama comprimida sirven a la vez como señal para la selección top-k.

### Paso 3: selección de bloques top-k

Toma los índices de los `k` bloques comprimidos con mayor puntuación. Carga los tokens originales sin comprimir de esos bloques y ejecuta la atención sobre ellos.

### Paso 4: atención de ventana deslizante

Toma los últimos `w` tokens y ejecuta la atención estándar contra ellos.

### Paso 5: puerta + combinación

Un pequeño MLP aplicado a la consulta produce tres pesos de puerta. La salida final es una suma ponderada de las salidas de las tres ramas.

### Paso 6: conteo de cómputo

Imprime el número de claves atendidas por consulta en cada rama y el total. Compáralo con `N` (atención completa). En una secuencia sintética de 1024 tokens con `l = 32, k = 4, w = 128`, NSA ve `32 + 128 + 128 = 288` claves por consulta frente a las 1024 de la atención completa — 3.5 veces menos.

## Úsalo

NSA ya está en producción en el propio pipeline de preentrenamiento de contexto largo de DeepSeek. Estado de integración en las pilas públicas de inferencia a fecha de abril de 2026:

- **Interno de DeepSeek**: nativo; los pesos publicados usan NSA o su sucesor, DSA (Deepseek Sparse Attention).
- **vLLM**: soporte experimental de NSA en desarrollo para los pesos de DeepSeek-V3.x.
- **SGLang**: benchmarks de NSA publicados; la ruta a producción sigue a vLLM.
- **llama.cpp / CPU**: sin soporte; la sobrecarga de la descomposición en kernels no compensa a los rendimientos de CPU.

Cuándo recurrir a NSA:

- Preentrenamiento o entrenamiento continuado apuntando a contexto de 64k o más, con un presupuesto de cómputo serio.
- Inferencia de los checkpoints de contexto largo del propio DeepSeek. Los pesos son nativos de NSA.

Cuándo no:

- Servir un modelo ya preentrenado con atención densa. No se puede incorporar NSA a posteriori sin entrenamiento continuado.
- Contextos por debajo de 16k. La sobrecarga de las tres ramas domina sobre el ahorro.
- Chat interactivo con batch de 1. La decodificación sensible a la latencia se beneficia, pero solo en contextos largos.

## Entrégalo

Esta lección produce `outputs/skill-nsa-integrator.md`. Dada la especificación de una ejecución de preentrenamiento de contexto largo, produce un plan de integración de NSA: tamaño de bloque de compresión, top-k, ventana deslizante, ancho del MLP de puerta, elección de kernel y las evaluaciones de contexto largo específicas que justificarían el cambio de arquitectura.

## Ejercicios

1. Ejecuta `code/main.py` en una secuencia sintética de 1024 tokens. Varía `(l, k, w)` entre tres presets e imprime los conteos de cómputo. Identifica el preset que consigue el menor número de claves por consulta manteniendo un 95% de recall frente a la atención completa en una prueba de aguja en un pajar (needle-in-a-haystack).

2. Reemplaza el compresor de promediado (mean-pool) por un pequeño MLP aprendido (2 capas, oculta de 32). Entrénalo en una tarea sintética donde la señal es el promedio de un bloque. Mide la brecha de perplejidad frente a la línea base de promediado en datos reservados.

3. Implementa el MLP de la puerta. Toma la consulta como entrada y produce tres escalares. Muestra que la puerta se comporta de forma sensata: ponderación casi uniforme en consultas aleatorias, peso fuerte en la rama seleccionada cuando la consulta apunta a un bloque muy atrás en la secuencia.

4. Calcula el presupuesto de memoria del caché KV para un modelo de 70B con NSA a contexto de 128k. Las cabezas KV son 8, la dimensión de cabeza 128, BF16. Compara con la atención completa y con MLA (la Fase 10 · 14 mostró las cifras de MLA). Identifica la longitud de secuencia en la que el caché KV de la rama de grano fino de NSA iguala al de la atención completa.

5. Lee la Sección 4 del artículo de NSA (arXiv:2502.11089) y explica en tres oraciones por qué las puntuaciones de atención de la rama comprimida se reutilizan para la selección top-k en lugar de calcular una puntuación de enrutamiento separada. Vincula la respuesta con el flujo de gradientes.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|------------------------|
| Rama comprimida | «Vista gruesa» | Atención sobre claves promediadas por bloque que proporciona contexto global en $O(N/l)$ claves por consulta |
| Rama seleccionada | «Bloques top-k» | Atención de grano fino sobre los `k` bloques con las puntuaciones más altas de la rama comprimida |
| Ventana deslizante | «Contexto local» | Atención sobre los últimos `W` tokens para patrones de corto alcance |
| Entrenabilidad nativa | «Preentrenar con la dispersión activada» | El patrón de dispersión se aprende durante el preentrenamiento; no se añade a posteriori en la inferencia |
| Tamaño de bloque de compresión l | «Tamaño de grupo para la vista gruesa» | Cuántos tokens se fusionan en un resumen; típicamente 32-64 |
| Top-k | «Bloques que se conservan» | Número de bloques comprimidos cuyos tokens sin comprimir se leen; típicamente 16 |
| Ventana deslizante W | «Radio de atención local» | Típicamente 512; más corta daña la coherencia local, más larga desperdicia cómputo |
| Puerta de rama | «Cómo mezclar las tres» | Salida de un MLP por posición que pondera las contribuciones de las tres ramas |
| Alineación con el hardware | «Dispersión amigable con los kernels» | Patrón disperso elegido de modo que el kernel real de GPU alcanza la aceleración teórica |
| DSA | «El sucesor de NSA» | Deepseek Sparse Attention, la arquitectura que siguió a NSA en la línea de DeepSeek |

## Lecturas adicionales

- [Yuan et al. — Native Sparse Attention: Hardware-Aligned and Natively Trainable Sparse Attention (arXiv:2502.11089, ACL 2025 Best Paper)](https://arxiv.org/abs/2502.11089) — el artículo
- [DeepSeek-V3 Technical Report (arXiv:2412.19437)](https://arxiv.org/abs/2412.19437) — la familia de arquitecturas a la que NSA apunta
- [Moonshot AI — MoBA: Mixture of Block Attention for Long-Context LLMs (arXiv:2502.13189)](https://arxiv.org/abs/2502.13189) — trabajo simultáneo, atención al estilo MoE sobre bloques
- [Beltagy et al. — Longformer: The Long-Document Transformer (arXiv:2004.05150)](https://arxiv.org/abs/2004.05150) — los orígenes de la ventana deslizante
- [Xiao et al. — StreamingLLM: Efficient Streaming Language Models with Attention Sinks (arXiv:2309.17453)](https://arxiv.org/abs/2309.17453) — la línea base de dispersión en inferencia sobre la que NSA mejora
- [Dao et al. — FlashAttention-2 (arXiv:2307.08691)](https://arxiv.org/abs/2307.08691) — la línea base de atención completa que los kernels de NSA superan a 64k