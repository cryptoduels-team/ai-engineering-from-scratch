# Atención diferencial (V2)

> La atención softmax reparte una pequeña cantidad de probabilidad sobre cada token no coincidente. A lo largo de 100k tokens ese ruido se acumula y ahoga la señal. Differential Transformer (Ye et al., ICLR 2025) lo corrige calculando la atención como la diferencia de dos softmax, restando el piso de ruido compartido. DIFF V2 (Microsoft, enero de 2026) es la reescritura de la pila de producción: iguala la latencia de decodificación del Transformer baseline, sin kernels personalizados, compatible con FlashAttention. Esta lección cubre de V1 a V2 de extremo a extremo, con una implementación de juguete funcional de la operación de diferencia que puedes ejecutar en Python con la stdlib.

**Tipo:** Construir
**Lenguajes:** Python (stdlib), Rust
**Prerrequisitos:** Fase 7 · 02 (autoatención), Fase 7 · 15 (variantes de atención), Fase 10 · 14 (recorrido de la arquitectura)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Enunciar con precisión por qué la atención softmax tiene un piso de ruido y por qué este crece con la longitud del contexto.
- Derivar la fórmula de la atención diferencial y explicar por qué la resta cancela el componente de ruido compartido conservando la señal.
- Recorrer el diff de V1 a V2: qué se volvió más rápido, qué se volvió más simple, qué se volvió más estable, y por qué cada cambio era necesario para el preentrenamiento de producción.
- Implementar la atención diferencial desde cero en Python puro y verificar empíricamente la propiedad de cancelación de ruido sobre una consulta sintética de señal más ruido.

## El problema

La atención softmax estándar tiene una propiedad matemática que se convierte en un dolor de cabeza operativo a escala. Para una consulta `q`, los pesos de atención son `softmax(qK^T / sqrt(d))`. Softmax nunca puede producir ceros exactos: cada token no coincidente recibe cierta masa positiva. Esa masa residual es ruido, y escala con la longitud del contexto. Con 128k tokens, incluso si cada token no coincidente recibe solo el 0.0001% de la probabilidad, 127 999 de ellos en conjunto contribuyen cerca del 13% del total. El modelo tiene que aprender a sortear un piso de ruido que crece con el contexto.

Empíricamente esto se manifiesta como interferencia entre cabezas de atención: citas alucinadas en RAG de contexto largo, fallos de lost-in-the-middle en tareas de recuperación con 100k tokens, y una degradación sutil de la precisión en benchmarks needle-in-haystack por encima de 32k. El paper de Differential Transformer (arXiv:2410.05258, ICLR 2025) midió la brecha: los DIFF Transformer alcanzaron menor perplejidad, mayor precisión en contexto largo y menos alucinaciones que baselines del mismo tamaño.

DIFF V1 tenía tres problemas que lo mantuvieron fuera de los pipelines de preentrenamiento de frontera. Su caché de valores tenía que cargarse dos veces por paso de decodificación, requería kernels CUDA personalizados que rompían la compatibilidad con FlashAttention, y su RMSNorm por cabeza desestabilizaba el entrenamiento prolongado a escala de 70B o más. DIFF V2 (blog de Microsoft unilm, 20 de enero de 2026) corrigió los tres. Esta lección recorre ambas versiones, construye el operador de diferencia y evalúa en benchmarks la cancelación de ruido sobre una consulta de juguete.

## El concepto

### El piso de ruido de softmax

Para una consulta `q` y las claves `K = [k_1, ..., k_N]`, los pesos de atención son:

```math
w_i = \frac{\exp(q \cdot k_i / \sqrt{d})}{\sum_j \exp(q \cdot k_j / \sqrt{d})}
```

Ningún `w_i` es nunca cero. Si `k_i` no guarda ninguna relación con `q`, el score `q . k_i` no es 0 — fluctúa en torno a cero con varianza `||q||^2 / d`. Tras la normalización softmax, cada token no relacionado todavía aporta `O(1/N)` a la suma ponderada. La contribución total de los tokens no relacionados es `O((N-1)/N) = O(1)` — no una cantidad pequeña.

Lo que el modelo quiere es algo como un top-k duro: peso alto en los tokens coincidentes, peso casi nulo en el resto. Softmax es demasiado suave para lograrlo directamente.

### La idea diferencial

Divide las proyecciones de Q y K de cada cabeza en dos: $Q = (Q_1, Q_2)$ y $K = (K_1, K_2)$. Calcula dos mapas de atención:

```math
\begin{aligned}
A_1 &= \mathop{\mathrm{softmax}}(Q_1 K_1^T / \sqrt{d}) \\
A_2 &= \mathop{\mathrm{softmax}}(Q_2 K_2^T / \sqrt{d})
\end{aligned}
```

Salida:

```math
\mathop{\mathrm{DiffAttn}} = (A_1 - \lambda \cdot A_2) V
```

La resta cancela cualquier distribución de ruido que los dos mapas compartan. Si ambos mapas tienen peso aproximadamente uniforme sobre los 127k tokens no relacionados (lo que ocurrirá con inicialización aleatoria), esos se cancelan. La señal — peso concentrado en los pocos tokens realmente relevantes — solo se cancela si aparece en ambos mapas con la misma magnitud, cosa que no ocurrirá una vez que el modelo se entrene.

`lambda` es un escalar aprendible por cabeza, parametrizado como `lambda = exp(lambda_q1 dot lambda_k1) - exp(lambda_q2 dot lambda_k2) + lambda_init`. Puede ser negativo. `lambda_init` adopta por defecto un número positivo pequeño como 0.8.

### Por qué esto se parece a la cancelación de ruido de los auriculares

Piensa en dos micrófonos ruidosos grabando la misma voz. Ambos captan al orador más ruido de fondo correlacionado. Resta uno del otro y el ruido compartido desaparece. La voz sobrevive porque las dos señales difieren en fase o amplitud lo suficiente como para impedir la cancelación total. El `lambda` por cabeza aprende exactamente este equilibrio.

### V1 vs V2: el diff

V1 mantenía el número de parámetros igual al del Transformer baseline. Para obtener dos consultas por cabeza redujo a la mitad la dimensión de cabeza. Eso costó expresividad de las cabezas y — más doloroso aún — redujo a la mitad la caché de valores por cabeza. La decodificación tenía que cargar la caché de valores dos veces por paso (una por cada rama softmax). Resultado: decodificación más lenta que la del baseline a pesar de igualar el número de parámetros.

V2 duplica el número de cabezas de consulta y mantiene las cabezas KV igual (tomando prestados parámetros de la up-projection). La dimensión de cabeza se mantiene igual que en el baseline. Tras la resta, la dimensión extra se proyecta de nuevo hacia abajo para coincidir con la proyección $O_W$ del Transformer baseline. Tres cosas ocurren a la vez:

1. La velocidad de decodificación iguala al baseline (la caché KV se carga una sola vez).
2. FlashAttention corre sin cambios (sin kernel personalizado).
3. La intensidad aritmética en decodificación sube (más cómputo por byte cargado desde HBM).

V2 también elimina la RMSNorm por cabeza que V1 usaba para estabilizar la resta. A escalas de preentrenamiento de clase 70B, esa RMSNorm desestabilizaba el entrenamiento tardío. V2 la reemplaza con un esquema de inicialización más simple que mantiene el entrenamiento estable sin el módulo extra.

### Cuándo recurrir a ella

| Carga de trabajo | Beneficio |
|----------|---------|
| RAG de contexto largo (64k+) | Mapas de atención más limpios, menos citas alucinadas |
| Benchmarks needle-in-haystack | Ganancia sustancial de precisión por encima de 32k |
| QA multidocumento | Menos interferencia entre documentos |
| Completación de código a 8k | Marginal, no vale la pena el cambio de arquitectura |
| Chat corto (< 4k) | Esencialmente indistinguible del baseline |

El valor crece con la longitud del contexto. Con 4k tokens el piso de ruido es lo bastante pequeño como para que la atención estándar funcione bien. Con 128k te está perjudicando.

### Cómo se combina con otros ajustes de 2026

| Característica | ¿Compatible con DIFF V2? |
|---------|------------------------|
| GQA | Sí (V2 aumenta las cabezas Q, no las KV) |
| MLA (DeepSeek) | Sí en principio; no hay paper publicado que los combine |
| MoE | Sí (la atención es independiente del bloque MLP) |
| RoPE | Sí (sin cambios) |
| YaRN / escalado de contexto largo | Sí (exactamente donde DIFF más ayuda) |
| FlashAttention | Sí en V2 (en V1, no) |
| Decodificación especulativa | Sí (el cambio de atención es invisible para el bucle spec-decode) |

```figure
differential-attention
```

## Constrúyelo

`code/main.py` implementa la atención diferencial en Python puro. Una consulta de juguete con una estructura conocida de señal más ruido te permite medir directamente la razón de cancelación de ruido.

### Paso 1: atención softmax estándar

Operaciones de matrices con la stdlib: listas de listas, matmul manual, softmax con resta del máximo para estabilidad numérica.

```python
def softmax(row):
    m = max(row)
    exps = [math.exp(x - m) for x in row]
    s = sum(exps)
    return [e / s for e in exps]
```

### Paso 2: dividir Q, K en dos mitades

Estilo V1: reducir a la mitad la dimensión de cabeza. Estilo V2: mantener la dimensión de cabeza y duplicar el número de cabezas. La implementación de juguete usa V1 por claridad pedagógica — las matemáticas son idénticas, solo cambia la contabilidad.

### Paso 3: dos ramas softmax + resta

```python
A1 = [softmax([dot(q1, k) / scale for k in K1]) for q1 in Q1]
A2 = [softmax([dot(q2, k) / scale for k in K2]) for q2 in Q2]
diff_weights = [[a1 - lam * a2 for a1, a2 in zip(r1, r2)] for r1, r2 in zip(A1, A2)]
out = [[sum(w * v[j] for w, v in zip(row, V)) for j in range(d_v)] for row in diff_weights]
```

Nota: los pesos de salida pueden ser negativos. Eso está bien — la caché de valores sigue manejando contribuciones con signo. La proyección V posterior absorbe el signo.

### Paso 4: medición de la cancelación de ruido

Construye una secuencia sintética de longitud 1024. Coloca el token de señal en una posición conocida y llena el resto con ruido. Calcula (a) el peso de atención softmax estándar sobre la posición de la señal y (b) el peso de atención diferencial. Mide la relación señal-ruido en cada caso. La atención DIFF produce de manera confiable una relación señal-ruido mayor por un factor de 3x-10x, según cuánto se hayan entrenado las dos ramas para diferir.

### Paso 5: contabilidad de parámetros V1 vs V2

Dada una configuración (hidden=4096, heads=32, d_head=128), imprime:

- Transformer baseline: Q, K, V de tamaño `hidden * hidden` cada uno, MLP de 4 * hidden.
- DIFF V1: Q, K de tamaño `hidden * hidden` cada uno, V de tamaño `hidden * hidden` (sin cambios), dimensión de cabeza reducida a la mitad internamente. Añade por cabeza `lambda` parámetros $(O(\text{heads} \cdot d_{\text{head}}))$.
- DIFF V2: Q de tamaño `2 * hidden * hidden`, K de tamaño `hidden * hidden`, V de tamaño `hidden * hidden`. La dimensión extra se proyecta de nuevo hacia abajo antes de $O_W$. Añade los mismos parámetros `lambda`.

El juguete mide el costo extra de parámetros para V2 (aproximadamente `hidden * hidden` extra por bloque de atención) y lo imprime.

## Úsalo

DIFF V2 aún no se despliega en todos los servidores de inferencia de producción a fecha de abril de 2026, pero la integración está en marcha en vLLM y SGLang. Mientras tanto, el patrón aparece en:

- Modelos de producción de contexto largo internos de Microsoft.
- Réplicas de investigación en varias rondas de entrenamiento de modelos abiertos que apuntan a contextos de 256k o más.
- Arquitecturas híbridas que combinan la atención DIFF con atención de ventana deslizante en capas alternas.

Cuándo recurrirías a esto en 2026:

- Entrenar un modelo nuevo desde cero apuntando a un contexto efectivo de 64k o más. Añade atención diferencial desde el principio; reentrenar más adelante es costoso.
- Hacer un ajuste fino de un modelo de contexto largo donde los fallos lost-in-the-middle dominan tu eval. Un LoRA sobre las proyecciones Q puede aproximar la estructura DIFF.

Cuándo no:

- Estás sirviendo un modelo denso preentrenado con rendimiento estable en contexto largo. El costo de reentrenamiento rara vez se amortiza sobre pesos ya existentes.
- Tu contexto está siempre por debajo de 16k. El piso de ruido es despreciable.

## Ponlo en producción

Esta lección produce `outputs/skill-diff-attention-integrator.md`. Dada una arquitectura de modelo, una longitud de contexto objetivo, un perfil de alucinaciones y un presupuesto de entrenamiento, produce un plan de integración para añadir atención diferencial a una nueva ronda de preentrenamiento o a un fine-tune con LoRA.

## Ejercicios

1. Ejecuta `code/main.py`. Verifica que la relación señal-ruido reportada para la atención diferencial sea superior a la de la atención softmax estándar en la consulta sintética. Varía la amplitud del ruido y muestra el punto de cruce en el que la atención estándar se vuelve inutilizable.

2. Calcula el delta en el número de parámetros del baseline a DIFF V1 y del baseline a DIFF V2 para un modelo de clase 7B (hidden=4096, heads=32, d_head=128, 32 capas). Muestra qué componentes ganaron parámetros y cuáles se mantuvieron iguales.

3. Lee la Sección 3 del paper de DIFF V1 (arXiv:2410.05258) y la Sección 2 del blog de DIFF V2 en Hugging Face. En dos oraciones, explica por qué la RMSNorm por cabeza de V1 era necesaria y por qué V2 pudo eliminarla sin provocar divergencia del entrenamiento.

4. Implementa una ablación: calcula la atención diferencial con `lambda = 0` (solo el primer softmax) y `lambda = 1` (resta completa). En la consulta sintética, mide cómo cambia la relación señal-ruido a lo largo del barrido. Identifica el `lambda` que maximiza la relación señal-ruido.

5. Extiende el juguete a GQA + DIFF V2. Elige 8 cabezas KV y 32 cabezas Q. Demuestra que el tamaño de la caché KV coincide con el de un modelo GQA baseline con la misma configuración (8, 32).

## Términos clave

| Término | Lo que dice la gente | Lo que en realidad significa |
|------|----------------|------------------------|
| Atención diferencial | "Dos softmax que se restan entre sí" | Divide Q, K en dos mitades, calcula dos mapas softmax, resta el segundo (escalado por $\lambda$) del primero y luego multiplica por V |
| Piso de ruido | "La cola no nula de softmax" | El peso $O(1/N)$ que softmax pone sobre cada token no relacionado, que suma $O(1)$ en contextos largos |
| lambda | "La escala de la resta" | Escalar aprendible por cabeza, parametrizado como `exp(lq1.lk1) - exp(lq2.lk2) + lambda_init`; puede ser negativo |
| DIFF V1 | "La versión de ICLR 2025" | Differential Transformer original; reduce a la mitad la dimensión de cabeza para conservar el número de parámetros, necesita kernel personalizado, decodificación más lenta |
| DIFF V2 | "La corrección de enero de 2026" | Duplica las cabezas Q manteniendo las KV; iguala la velocidad de decodificación del baseline y funciona con FlashAttention |
| RMSNorm por cabeza | "El estabilizador de V1" | Norma extra que V1 aplicaba tras la diferencia; V2 la eliminó para evitar inestabilidad en el entrenamiento tardío |
| Relación señal-ruido | "Cuánta atención se desperdicia" | Razón entre el peso en la posición de la señal verdadera y el peso promedio en posiciones no relacionadas |
| Lost in the middle | "Modo de fallo en contexto largo" | Fenómeno empírico en el que la precisión de recuperación cae para los documentos en el medio de un contexto largo — la atención DIFF lo reduce |
| Intensidad aritmética | "FLOPs por byte cargado" | Razón que V2 aumentó en la decodificación al duplicar las consultas por cada carga KV; importante para la decodificación limitada por memoria |

## Lecturas adicionales

- [Ye et al. — Differential Transformer (arXiv:2410.05258, ICLR 2025)](https://arxiv.org/abs/2410.05258) — el paper original con la teoría de cancelación de ruido y las ablaciones de contexto largo
- [Microsoft unilm — Differential Transformer V2 (blog de Hugging Face, enero de 2026)](https://huggingface.co/blog/microsoft/diff-attn-v2) — la reescritura de la pila de producción, que iguala la decodificación del baseline y es compatible con FlashAttention
- [Understanding Differential Transformer Unchains Pretrained Self-Attentions (arXiv:2505.16333)](https://arxiv.org/abs/2505.16333) — análisis teórico de por qué la resta recupera la estructura de atención preentrenada
- [Shared DIFF Transformer (arXiv:2501.17900)](https://arxiv.org/html/2501.17900) — variante con compartición de parámetros
- [Vaswani et al. — Attention Is All You Need (arXiv:1706.03762)](https://arxiv.org/abs/1706.03762) — el Transformer baseline al que DIFF aplica la resta
- [Liu et al. — Lost in the Middle (arXiv:2307.03172)](https://arxiv.org/abs/2307.03172) — el benchmark de contexto largo al que apunta la atención DIFF