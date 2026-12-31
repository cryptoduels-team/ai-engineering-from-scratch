---
id: information-numerics
title: Information Theory and Numerical Stability
code: IT
subtitle: Entropía, entropía cruzada, KL, softmax estable, log-sum-exp, formatos de coma flotante, PCA y distancias.
hue: 280
sources: phases/01-math-foundations/09-information-theory, phases/01-math-foundations/10-dimensionality-reduction, phases/01-math-foundations/13-numerical-stability, phases/01-math-foundations/14-norms-and-distances
source_hash: d0a4a6ec261cbebc
---

## Fórmulas de información
type: concepts
from: phases/01-math-foundations/09-information-theory/docs/en.md

- **Sorpresa**: $I(x) = -\log p(x)$. Base 2 da bits. Base e da nats.
- **Entropía**: $H(P) = -\sum_x p(x) \log p(x)$. Moneda justa 1 bit. Una moneda al 99% da 0.08 bits.
- **Entropía cruzada**: $H(P,Q) = -\sum_x p(x) \log q(x)$. Con una etiqueta one-hot se obtiene $-\log q(\text{clase verdadera})$.
- **Divergencia KL**: $D_{KL}(P \Vert Q) = H(P,Q) - H(P)$. No es simétrica.
- **Información mutua**: $I(X;Y) = H(X) + H(Y) - H(X,Y)$. Cero significa independientes.
- **Entropía condicional**: $H(Y \mid X) = H(X,Y) - H(X)$. Las particiones de un árbol de decisión la minimizan.
- **Perplejidad**: $e^{H(P,Q)}$ en nats. Perplejidad 50 es una elección uniforme entre 50 tokens.
- **Suavizado de etiquetas**: $(1-\epsilon)\,\text{duro} + \epsilon / K$. Con 0.1 y 4 clases la clase verdadera recibe 0.925.
- **Unidades**: 1 nat son 1.4427 bits. PyTorch y TensorFlow usan nats.

## Ruta estable de pérdida
type: architecture
from: phases/01-math-foundations/13-numerical-stability/docs/en.md, phases/01-math-foundations/13-numerical-stability/code/numerical.py, phases/01-math-foundations/09-information-theory/docs/en.md

```arch
node | logits | 1,1 | Logits | puntuaciones crudas z
node | max | 2,1 | Restar máximo | c = max(x)
node | lse | 3,1 | Log-sum-exp | el término mayor es exp(0) = 1
node | lsm | 4,1 | log_softmax_stable | z menos lse
node | ce | 4,2 | Cross-entropy | menos log prob de la clase verdadera
node | kl | 3,2 | Divergencia KL | CE menos entropía
node | ppl | 2,2 | Perplejidad | exp de la CE media
edge | logits | max |
edge | max | lse | desplazado
edge | lse | lsm |
edge | lsm | ce | log probs
edge | ce | kl |
edge | ce | ppl |
```

## Softmax estable, LSE y entropía cruzada
type: annotated-code
lang: python
from: phases/01-math-foundations/13-numerical-stability/code/numerical.py

```python
def logsumexp_stable(values):
    c = max(values)                                # el exponente mayor pasa a ser 0
    return c + math.log(sum(math.exp(v - c) for v in values))

def log_softmax_stable(logits):
    c = max(logits)
    lse = c + math.log(sum(math.exp(z - c) for z in logits))
    return [z - lse for z in logits]               # logaritmos de probabilidades sin desbordamiento

def cross_entropy_stable(true_class, logits):
    log_probs = log_softmax_stable(logits)
    return -log_probs[true_class]                  # nunca calcula log(0)
```

## Tareas en el código
type: task-table
from: phases/01-math-foundations/09-information-theory/code/information_theory.py, phases/01-math-foundations/13-numerical-stability/code/numerical.py

| Tarea | Código |
|---|---|
| Entropía en bits | `entropy(probs, base=2)` |
| Divergencia KL | `kl_divergence(p, q, base=2)` |
| Perplejidad desde CE medio | `perplexity(avg_cross_entropy, base="e")` |
| Softmax seguro | `softmax_stable(logits)` |
| Gradiente numérico | `numerical_gradient(f, x, h=1e-5)` |
| Compara con retropropagación | `check_gradient(analytical, numerical)` |
| Recorta la norma del gradiente | `clip_by_norm(gradients, max_norm)` |
| Varianza con media grande | `welford_variance(values)` |

## Formatos float y límites
type: defaults
from: phases/01-math-foundations/13-numerical-stability/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Máximo de float64 | 1.8e308 | 11 bits de exponente, ~15-16 dígitos |
| Máximo de float32 | 3.4028235e+38 | 8 bits de exponente, ~7-8 dígitos |
| Mínimo normal de float32 | 1.175e-38 | Los denormals llegan a 1.401e-45 |
| Overflow de exp en float32 | exp(89.0) | Da inf. exp(88.7) aún cabe |
| Underflow de exp en float32 | exp(-104) | Da 0.0 |
| Máximo de float16 | 65,504 | Gradientes bajo ~6e-8 se vuelven 0 |
| Máximo de bfloat16 | 3.4e38 | 8 bits de exponente, 7 de mantisa |
| Epsilon de máquina float32 | 1.19e-7 | El e más chico con 1.0 + e != 1.0 |

## Precisión mixta con escalado de pérdida
type: flow
from: phases/01-math-foundations/13-numerical-stability/docs/en.md

1. **Pesos maestros**: conserva una copia float32 de los pesos.
2. **Pasada forward**: córrela en float16 por velocidad.
3. **Pérdida**: calcúlala en float32 para prevenir overflow.
4. **Escala**: multiplica la pérdida por un factor, por ejemplo 1024.
5. **Pasada backward**: córrela en float16. Los gradientes son 1024x más grandes.
6. **Desescala**: divide los gradientes por 1024 antes del paso.
7. **Actualización**: cambia los pesos maestros en float32.
8. **Escala dinámica**: empieza en 65536. Divídelo entre 2 si hay inf; dúplalo tras N pasos limpios.

## Perillas y umbrales
type: defaults
from: phases/01-math-foundations/13-numerical-stability/docs/en.md, phases/01-math-foundations/10-dimensionality-reduction/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `h` de comprobación de gradiente | 1e-5 | Típico 1e-5 a 1e-7 |
| La comprobación aprueba con | 1e-7 | Sobre 1e-3 algo está mal |
| `max_norm` | 1.0 | Transformers; 0.5 para RL |
| `epsilon` de LayerNorm | 1e-5 | Previene división por cero |
| Estado en log y división | 1e-8 | `log(x + 1e-8)` |
| Perplejidad de t-SNE | 5-50 | La lección usa 30 |
| `n_neighbors` de UMAP | 15 | Con `min_dist` 0.1 |
| Varianza acumulada de PCA | 0.95 | 90-95%

## Elige una distancia
type: command-table
from: phases/01-math-foundations/14-norms-and-distances/docs/en.md, phases/01-math-foundations/14-norms-and-distances/code/distances.py

| Comando | Qué hace |
|---|---|
| `l2_distance(a, b)` | Píxeles y datos espaciales comparables |
| `l1_distance(a, b)` | Características dispersas y resistencia a valores atípicos |
| `linf_distance(a, b)` | Desviación peor caso en una dimensión |
| `mahalanobis_distance(x, y, cov_matrix)` | Valores atípicos con características correlacionadas |
| `cosine_similarity(a, b)` | Texto y embeddings; ignora la magnitud |
| `dot_product(a, b)` | Recomendación; la magnitud indica popularidad |
| `jaccard_similarity(set_a, set_b)` | Conjuntos y etiquetas; IoU para segmentación |
| `edit_distance(s1, s2)` | Cadenas: inserta, borra o sustituye |

## Reduce dimensiones
type: concepts
from: phases/01-math-foundations/10-dimensionality-reduction/docs/en.md, phases/01-math-foundations/10-dimensionality-reduction/code/dim_reduction.py

- **Maldición de la dimensionalidad**: a 1000 dimensiones el ratio de distancia max/min es ~1.02.
- **PCA**: centra, covarianza, `np.linalg.eigh`, ordena por autovalor, conserva las k principales.
- **Ratio explicado**: un autovalor dividido por la suma de todos los autovalores.
- **Elección de k**: conserva el 90-95% de la varianza, busca el codo o prueba varios valores de k.
- **Error de reconstrucción**: suma de los autovalores descartados. Un error alto sugiere un valor atípico.
- **t-SNE**: conserva vecinos locales. Estocástico y $O(n^2)$. Los huecos no significan nada.
- **UMAP**: más rápido que t-SNE. Conserva más estructura global.
- **Kernel PCA**: PCA en un espacio kernel. RBF separa círculos concéntricos.

## Preguntas
type: qa
from: phases/01-math-foundations/13-numerical-stability/docs/en.md, phases/01-math-foundations/14-norms-and-distances/docs/en.md, phases/01-math-foundations/09-information-theory/docs/en.md

- **¿Por qué sustraer el máximo?** El término más grande se vuelve exp(0) = 1. La suma es al menos 1.
- **¿Por qué bfloat16 para entrenamiento?** Tiene el rango de float32. El escalado de pérdida usualmente no es necesario.
- **¿Por qué minimizar la entropía cruzada?** Equivale a minimizar la log-verosimilitud negativa. H(P) es constante.
- **¿Por qué KL no es una distancia?** No es simétrica y falla la desigualdad triangular.
- **¿Por qué Wasserstein para GANs?** Da gradientes cuando las distribuciones no se solapan.
- **¿Por qué L1 da pesos dispersos?** Los contornos de la pérdida tocan el rombo L1 en una esquina.
- **¿Por qué diferencias centradas?** El error es $O(h^2)$. Las diferencias hacia adelante dan $O(h)$.

## Bugs numéricos
type: troubleshooting
from: phases/01-math-foundations/13-numerical-stability/docs/en.md, phases/01-math-foundations/13-numerical-stability/code/numerical.py

| Síntoma | Causa | Arreglo |
|---|---|---|
| Pérdida NaN tras varias épocas | Desbordamiento de softmax por logits grandes | Estabiliza softmax, reduce la tasa y recorta los gradientes |
| La pérdida se queda en log(num_classes) | Salidas casi uniformes, sin aprendizaje | Revisa etiquetas, pérdida y ReLU muertas |
| Exactitud de validación 1-3% más baja | Precisión mixta sin escalado de pérdida | Escalado de pérdida dinámico o bfloat16 |
| Norma de gradiente 0.0 en algunas capas | ReLU muertas o underflow de float16 | LeakyReLU o GELU, escalado de gradientes |
| Los resultados difieren entre GPUs | La suma float no es asociativa | `torch.use_deterministic_algorithms(True)` |
| `exp()` devuelve inf en la pérdida | Logits crudos sin restar el máximo | `torch.nn.functional.log_softmax()` |
| Diverge tras pasar a float16 | Gradientes bajo 6e-8, valores sobre 65,504 | AMP con escalado de pérdida, o bfloat16 |
| Varianza incorrecta con valores grandes | Cancelación catastrófica | `welford_variance` o centra los datos |

## Consejos
type: tips
from: phases/01-math-foundations/13-numerical-stability/docs/en.md, phases/01-math-foundations/14-norms-and-distances/docs/en.md

- No compares floats con `==`. Usa `math.isclose()`.
- Verifica nan e inf tras cada pasada forward mientras depuras: `math.isfinite(x)`.
- Limita las entradas de exp: `exp(clamp(x, -80, 80))`.
- Recorta por norma con `torch.nn.utils.clip_grad_norm_()`. Mantiene la dirección del gradiente.
- Verifica cada capa o pérdida nueva con `torch.autograd.gradcheck()`.
- Con embeddings normalizados L2, coseno y producto punto dan el mismo resultado.