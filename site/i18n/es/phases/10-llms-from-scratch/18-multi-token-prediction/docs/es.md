# Multi-Token Prediction (MTP)

> Todos los LLM autorregresivos, desde GPT-2 hasta Llama 3, entrenan con una sola pérdida por posición: predecir el siguiente token. DeepSeek-V3 añadió una segunda pérdida por posición: predecir el token posterior a ese. Los 14B de parámetros extra (sobre un modelo de 671B) se destilaron de vuelta al modelo principal mediante el flujo de gradientes, y las cabezas MTP entrenadas se reutilizaron en inferencia como borradores para la decodificación especulativa con 80%+ de aceptación. La ganancia de 1.8× en rendimiento de generación salió gratis. Esta lección construye el módulo MTP secuencial del informe técnico de DeepSeek, calcula la pérdida y la disposición de parámetros de la cabeza compartida, y explica por qué MTP conserva la cadena causal mientras que el MTP paralelo original de Gloeckle et al. la rompía.

**Tipo:** Construir
**Lenguajes:** Python (stdlib), Rust
**Prerrequisitos:** Fase 10 · 04 (pre-entrenamiento de un mini GPT), Fase 10 · 15 (decodificación especulativa)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Enunciar el objetivo de entrenamiento de MTP y derivar la pérdida conjunta a través de las profundidades de predicción.
- Explicar la diferencia entre las cabezas MTP paralelas de Gloeckle et al. (2024) y los módulos MTP secuenciales de DeepSeek-V3, y por qué el diseño secuencial preserva la cadena causal.
- Calcular el sobrecoste de parámetros y memoria de añadir módulos MTP a una ejecución de pre-entrenamiento.
- Implementar un módulo MTP desde cero: el embedding compartido, el bloque transformer por profundidad, la proyección y la cabeza de salida compartida.

## El problema

La predicción del siguiente token es el objetivo de entrenamiento estándar de los LLM. Cada estado oculto se supervisa para predecir exactamente una cosa: el token inmediatamente posterior. Esa es una señal sorprendentemente débil. La mayor parte de la información de una secuencia va más allá de un token — estructura, coherencia, factualidad, flujo aritmético. El modelo tiene que aprender eso acumulando muchas señales de un solo token sobre billones de tokens.

MTP pregunta: ¿y si cada estado oculto se supervisara para predecir múltiples tokens futuros a la vez? Gloeckle et al. (Meta, 2024) demostraron que esto ayuda. Su implementación puso varias cabezas de salida independientes sobre el backbone, cada una prediciendo un offset diferente. Paralelo, simple, pero las cabezas veían el mismo estado oculto sin ningún refinamiento jerárquico — y las predicciones no se encadenaban causalmente, así que no podían usarse para decodificación especulativa.

DeepSeek-V3 (diciembre de 2024) rediseñó MTP como módulos secuenciales que conservan la cadena causal en cada profundidad de predicción. El modelo predice `t+1` a partir de `h_i^(0)`, luego predice `t+2` a partir de un nuevo estado oculto `h_i^(1)` que combinaba `h_i^(0)` con el embedding `E(t+1)`, y así sucesivamente. Cada profundidad es su propio bloque transformer pequeño. El embedding compartido y la cabeza de salida compartida mantienen modesto el sobrecoste de parámetros. A la escala de DeepSeek-V3, 14B de parámetros extra en los módulos MTP sobre los 671B de pesos del modelo principal. Ese 2% de sobrecoste compró señales de entrenamiento más densas Y un borrador de decodificación especulativa listo para usar en inferencia.

Esta lección construye un único módulo MTP y la pérdida de D profundidades desde cero. Las matemáticas son limpias. La implementación son 150 líneas.

## El concepto

### La receta del MTP secuencial

DeepSeek-V3 añade `D` módulos MTP sobre el modelo principal. El modelo principal predice `t_{i+1}`. Cada módulo `k` (para `k = 1..D`) predice el token `k` pasos más adelante, `t_{i+k+1}`, dado un prefijo hasta la posición `i`.

El módulo `k` consiste en:

- Un bloque transformer `T_k` con su propia atención y MLP.
- Una matriz de proyección `M_k` que combina el estado oculto de la profundidad anterior con el embedding del token objetivo de la siguiente profundidad.
- El embedding compartido `E` (el mismo del modelo principal).
- La cabeza de salida compartida `Out` (la misma del modelo principal).

En el entrenamiento, para un prefijo hasta la posición `i`, el estado oculto por profundidad es:

```math
\begin{aligned}
h_i^{(0)} &= \text{salida del cuerpo principal del modelo en la posición } i \\
h_i^{(k)} &= T_k\Big( M_k \cdot \mathop{\mathrm{concat}}\big(\mathop{\mathrm{RMSNorm}}(h_i^{(k-1)}), \mathop{\mathrm{RMSNorm}}(E(t_{i+k}))\big) \Big) \quad \text{para } k \ge 1
\end{aligned}
```

La predicción por profundidad es:

```math
\text{logits}_{i+k+1} = \mathop{\mathrm{Out}}(h_i^{(k)}) \quad \text{para } k = 1, \ldots, D
```

La pérdida por profundidad es la entropía cruzada contra el `t_{i+k+1}` objetivo:

```math
L_k = \mathop{\mathrm{CE}}(\text{logits}_{i+k+1}, t_{i+k+1})
```

La pérdida conjunta a través de las profundidades:

```math
L_{\text{MTP}} = \frac{\lambda}{D} \sum_{k=1}^{D} L_k
```

`lambda` es un pequeño factor de ponderación — DeepSeek-V3 usa 0.3 para el primer 10% del entrenamiento y 0.1 después. La pérdida total de entrenamiento es `L_main + L_MTP`.

### Por qué secuencial y no paralelo

El MTP paralelo original de Gloeckle tenía D cabezas de salida, cada una aplicada directamente a `h_i^(0)`. Cada cabeza predice `t_{i+k}` a partir del mismo estado oculto del backbone. Eso entrena bien, pero las predicciones no están condicionadas entre sí. No se puede usar la salida de `head_1` para ayudar a `head_2` — las cabezas disparan en paralelo.

El diseño secuencial de DeepSeek-V3 construye `h_i^(k)` a partir de `h_i^(k-1)` más el embedding del siguiente token real `E(t_{i+k})`. Eso preserva la cadena causal: para predecir `t_{i+k+1}`, el módulo en la profundidad `k` ve lo que había en `t_{i+k}`. Esto es estructuralmente idéntico a cómo un decoder autorregresivo consume su propia salida, lo que hace que los módulos MTP sean directamente utilizables como borradores para la decodificación especulativa.

En inferencia: se introduce `h_i^(k-1)` y el `t_{i+k}` propuesto en el módulo `k`, y se obtiene una predicción para `t_{i+k+1}`. Se repite. Eso es exactamente un borrador al estilo EAGLE, usando el módulo MTP entrenado como la red de borrador. DeepSeek-V3 reporta 80%+ de aceptación en el primer módulo MTP y una aceleración de ~1.8×.

### Contabilidad de parámetros

Para un modelo con dimensión oculta `h` y vocabulario `V`:

- Modelo principal: miles de millones de parámetros, más una cabeza de salida de tamaño `V * h`.
- Cabeza de salida compartida: se reutiliza la cabeza del modelo principal. Sin parámetros extra.
- Embedding compartido: se reutiliza el embedding del modelo principal. Sin parámetros extra.
- Por módulo MTP:
  - Proyección `M_k`: `(2h) * h = 2h^2`.
  - Bloque transformer `T_k`: atención (`4h^2` para MHA) más MLP (típicamente `8h^2` para SwiGLU con ratio 8/3). Unos `12h^2` por bloque.

Total extra por módulo: `~14h^2`. Para el `h = 7168` de DeepSeek-V3, D = 1 módulo: `~14 * 7168^2 = ~720M` parámetros sobre el papel. DeepSeek-V3 reporta 14B — la diferencia se debe sobre todo a que las capas de expertos también son MoE en el módulo MTP.

### El beneficio de la decodificación especulativa

Durante el pre-entrenamiento, los módulos MTP ralentizan el entrenamiento en torno a un 10% (más cómputo en el forward, pérdida extra). El beneficio es doble:

1. Señal de entrenamiento más densa. Cada estado oculto ve D+1 objetivos de supervisión. Efecto medido en MMLU, GSM8K, MATH, HumanEval: mejoras consistentes de unos pocos puntos porcentuales en las pruebas de ablación de DeepSeek-V3.

2. Borrador de decodificación especulativa gratis en inferencia. El módulo MTP ya está entrenado para predecir los próximos tokens. Reutilizado como red de borrador, entrega tasas de aceptación de 80%+. A ese nivel, la decodificación especulativa con N=3 o N=5 da un rendimiento de 1.8×. El coste del 10% en tiempo de entrenamiento se amortiza la primera vez que se ejecuta inferencia.

### Relación con EAGLE

EAGLE entrena un pequeño modelo de borrador SEPARADAMENTE después del pre-entrenamiento. MTP integra el borrador dentro del pre-entrenamiento. Las dos aproximaciones convergen en tasas de aceptación similares pero mediante procesos distintos:

| Dimensión | EAGLE-3 | MTP (DeepSeek-V3) |
|-----------|---------|------------------|
| Cuándo se entrena | Post-pre-entrenamiento | Durante el pre-entrenamiento |
| Compatible hacia atrás con pesos existentes | Sí | No (hay que re-entrenar) |
| Parámetros del borrador | 1-2 capas transformer | 1 bloque transformer + proyección |
| Tasa de aceptación | 0.88-0.92 | 0.80+ en profundidad 1 |
| Beneficio más allá de la aceleración | Solo decodificación especulativa | Señal de entrenamiento más densa + aceleración |

```figure
multi-token-predict
```

## Constrúyelo

`code/main.py` construye un único módulo MTP de principio a fin: embedding compartido, proyección, bloque transformer, cabeza de salida compartida. Después calcula la pérdida de entropía cruzada por profundidad sobre una secuencia sintética corta e imprime el recuento de parámetros por componente. Un vocabulario de juguete de 32 tokens mantiene los números legibles.

### Paso 1: tabla de embedding compartida

Una única tabla `vocab_size x hidden` es usada por el modelo principal Y por cada módulo MTP en cada profundidad. No una segunda copia — literalmente el mismo tensor.

### Paso 2: la combinación por profundidad

```python
def combine(prev_hidden, next_token_embed, M_k):
    # concatena por la dimensión de características y proyecta a la dimensión oculta
    concat = rms_norm(prev_hidden) + rms_norm(next_token_embed)  # suma de vectores como aproximación
    projected = matvec(M_k, concat)
    return projected
```

El DeepSeek-V3 real concatena los dos vectores normalizados con RMSNorm hasta `[2h]` y proyecta con una matriz `h x 2h`. El juguete usa la suma de vectores por brevedad de la stdlib.

### Paso 3: el bloque transformer en la profundidad k

Autoatención más MLP. En el juguete, un bloque de atención lineal de una capa y un MLP SwiGLU mantienen la estructura visible sin numpy.

### Paso 4: la cabeza de salida compartida

Se reutiliza la proyección de salida del modelo principal. Logits sobre el vocabulario.

### Paso 5: pérdida por profundidad

Entropía cruzada de softmax(logits) contra el token objetivo en el offset `k+1`. Se agrega a través de las profundidades con el factor de escala `lambda / D`.

### Paso 6: contabilidad de parámetros

Imprime el recuento total de parámetros, el recuento de los compartidos (embedding, cabeza) y el recuento extra por módulo. Muestra la razón entre el extra de MTP y el tamaño del modelo principal.

## Úsalo

MTP está integrado en DeepSeek-V3 (diciembre de 2024) y en la serie DeepSeek-R1. En inferencia:

- El propio stack de serving de DeepSeek consume los módulos MTP como decodificadores especulativos sin configuración adicional.
- vLLM y SGLang tienen rutas de integración para el MTP de DeepSeek-V3 a fecha de abril de 2026.
- El tutorial de SGLang para ROCm de AMD muestra una configuración específica de decodificación especulativa con MTP con una aceleración medida de 1.8× en el checkpoint de V3.

Cuándo usar MTP en una nueva ejecución de pre-entrenamiento:

- Controlas el pipeline completo de pre-entrenamiento y quieres acumular señal de entrenamiento más densa.
- Sabes que vas a servir el modelo a escala y quieres decodificación especulativa gratis.
- Tu dimensión oculta es de al menos 4096. A escala 1B el sobrecoste perjudica más de lo que la ganancia ayuda.

Cuándo no:

- Hacer un ajuste fino de un modelo denso pre-entrenado existente. El módulo MTP no está entrenado.
- Modelos de investigación en los que quieres un baseline limpio con el que comparar. MTP cambia la arquitectura.

## Entrégalo

Esta lección produce `outputs/skill-mtp-planner.md`. Dada una especificación de la ejecución de pre-entrenamiento (tamaño del modelo, datos, cómputo), devuelve un plan para integrar MTP: número de profundidades D, el schedule de `lambda`, el sobrecoste de memoria y el cableado de la decodificación especulativa en tiempo de inferencia.

## Ejercicios

1. Ejecuta `code/main.py`. Muestra que la pérdida por profundidad decrece de forma monótona a medida que la señal sintética se refuerza. Modifica el sintético para usar un patrón fijo y verifica que tanto la pérdida de profundidad-1 como la de profundidad-2 convergen.

2. Calcula el sobrecoste de parámetros para un modelo denso de 70B (dimensión oculta 8192, 80 capas) con D=1 módulo MTP. Compáralo con el sobrecoste reportado de 14B de DeepSeek-V3. Explica por qué el número de DeepSeek es mayor: el bloque transformer MTP hereda la misma estructura MoE, lo que infla el recuento de parámetros por módulo.

3. Implementa D=2 en el juguete: añade un segundo módulo MTP que tome $h^{(1)}$ y prediga `t_{i+3}`. Verifica que la pérdida conjunta y la contabilidad de parámetros coinciden con las ecuaciones 19-21 del paper de DeepSeek.

4. Cambia el juguete a MTP paralelo (estilo Gloeckle): añade D cabezas de salida sobre el estado oculto principal, cada una prediciendo un offset diferente. Mide cómo se comparan las pérdidas por profundidad con la versión secuencial sobre la misma señal sintética. La versión secuencial debería producir una pérdida de profundidad-k menor para k > 1 porque condiciona sobre las predicciones intermedias.

5. Usa el módulo MTP entrenado como un borrador estilo EAGLE: llama al módulo k para que proponga `t_{i+k+1}` en inferencia. Mide la tasa de aceptación de estos tokens propuestos frente a las predicciones del modelo principal sobre una secuencia held-out. Si alcanzas 50%+ en el juguete, has reproducido la propiedad empírica de MTP como borrador.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|------------------------|
| Módulo MTP | "Bloque de pérdida extra" | Un pequeño bloque transformer más una proyección que predice un token `k` posiciones por delante del modelo principal |
| Profundidad de predicción | "Qué offset" | El entero `k` tal que el módulo `k` predice `t_{i+k+1}` desde un prefijo hasta la posición `i` (el modelo principal es la profundidad 0 y predice `t_{i+1}`) |
| MTP paralelo | "Estilo Gloeckle" | D cabezas independientes sobre el mismo estado oculto del backbone, sin cadena condicional |
| MTP secuencial | "Estilo DeepSeek-V3" | Cada módulo condiciona sobre el estado oculto de la profundidad anterior más el embedding del siguiente token; preserva la cadena causal |
| Cabeza de salida compartida | "Reutilizar la cabeza principal" | Los módulos MTP llaman a la LM head del modelo principal, no a una proyección de salida separada |
| Embedding compartido | "Reutilizar la tabla principal" | La misma tabla de embedding del vocabulario se usa en todas partes; sin parámetros duplicados |
| Matriz de proyección $M_k$ | "Combinar oculto + siguiente token" | Una capa lineal `h x 2h` que integra el estado oculto anterior y el embedding del token objetivo en la entrada de la siguiente profundidad |
| Pérdida conjunta $L_{\text{MTP}}$ | "Pérdidas extra promediadas" | Media aritmética de las pérdidas de entropía cruzada por profundidad, escalada por `lambda` |
| Tasa de aceptación en profundidad 1 | "Con qué frecuencia acierta el borrador MTP" | La tasa con la que la predicción top-1 del módulo MTP con D=1 coincide con la predicción top-1 del modelo principal; 80%+ en DeepSeek-V3 |
| Ponderación Lambda | "Importancia de la pérdida extra" | Factor de escala por profundidad; 0.3 al inicio del entrenamiento, 0.1 más adelante en DeepSeek-V3 |

## Lecturas adicionales

- [DeepSeek-AI — DeepSeek-V3 Technical Report (arXiv:2412.19437)](https://arxiv.org/abs/2412.19437) — la descripción completa del MTP secuencial (Sección 2.2), incluidas las ecuaciones de la pérdida conjunta y la aceleración de 1.8× en inferencia
- [Gloeckle et al. — Better & Faster Large Language Models via Multi-token Prediction (arXiv:2404.19737)](https://arxiv.org/abs/2404.19737) — el baseline de MTP paralelo que el diseño de DeepSeek mejora
- [Model card de DeepSeek-V3 en Hugging Face](https://huggingface.co/deepseek-ai/DeepSeek-V3) — 685B en total (671B principal + 14B MTP), notas de despliegue
- [Leviathan et al. — Fast Inference from Transformers via Speculative Decoding (arXiv:2211.17192)](https://arxiv.org/abs/2211.17192) — el marco de decodificación especulativa en el que encaja MTP
- [Li et al. — EAGLE-3 (arXiv:2503.01840)](https://arxiv.org/abs/2503.01840) — la arquitectura de borrador de EAGLE de 2025, la contraparte con la que compite MTP