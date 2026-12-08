---
id: information-numerics
title: Information Theory and Numerical Stability
code: IT
subtitle: Entropy, cross-entropy and KL, stable softmax and log-sum-exp, float formats, PCA and distance choice.
hue: 280
sources: phases/01-math-foundations/09-information-theory, phases/01-math-foundations/10-dimensionality-reduction, phases/01-math-foundations/13-numerical-stability, phases/01-math-foundations/14-norms-and-distances
source_hash: d0a4a6ec261cbebc
---

## Fórmulas de información
type: concepts
from: phases/01-math-foundations/09-information-theory/docs/en.md

- **Sorpresa**: $I(x) = -\log p(x)$. Base 2 da bits. Base e da nats.
- **Entropía**: $H(P) = -\sum_x p(x) \log p(x)$. Moneda justa 1 bit. Una moneda al 99% da 0.08 bits.
- **Cross-entropy**: $H(P,Q) = -\sum_x p(x) \log q(x)$. Un label one-hot da $-\log q(\text{true class})$.
- **Divergencia KL**: $D_{KL}(P \Vert Q) = H(P,Q) - H(P)$. No es simétrica.
- **Información mutua**: $I(X;Y) = H(X) + H(Y) - H(X,Y)$. Cero significa independientes.
- **Entropía condicional**: $H(Y \mid X) = H(X,Y) - H(X)$. Los splits de un árbol de decisión la minimizan.
- **Perplejidad**: $e^{H(P,Q)}$ en nats. Perplejidad 50 es una elección uniforme entre 50 tokens.
- **Label smoothing**: $(1-\epsilon)\,\text{hard} + \epsilon / K$. Con 0.1 y 4 clases la clase verdadera recibe 0.925.
- **Unidades**: 1 nat son 1.4427 bits. PyTorch y TensorFlow usan nats.

## Ruta de loss estable
type: architecture
from: phases/01-math-foundations/13-numerical-stability/docs/en.md, phases/01-math-foundations/13-numerical-stability/code/numerical.py, phases/01-math-foundations/09-information-theory/docs/en.md

```arch
node | logits | 1,1 | Logits | raw scores z
node | max | 2,1 | Subtract max | c = max(x)
node | lse | 3,1 | Log-sum-exp | largest term is exp(0) = 1
node | lsm | 4,1 | log_softmax_stable | z minus lse
node | ce | 4,2 | Cross-entropy | minus log prob of true class
node | kl | 3,2 | KL divergence | CE minus entropy
node | ppl | 2,2 | Perplexity | exp of mean CE
edge | logits | max |
edge | max | lse | shifted
edge | lse | lsm |
edge | lsm | ce | log probs
edge | ce | kl |
edge | ce | ppl |
```

## Softmax estable, LSE y cross-entropy
type: annotated-code
lang: python
from: phases/01-math-foundations/13-numerical-stability/code/numerical.py

```python
def logsumexp_stable(values):
    c = max(values)                                # largest exponent becomes 0
    return c + math.log(sum(math.exp(v - c) for v in values))

def log_softmax_stable(logits):
    c = max(logits)
    lse = c + math.log(sum(math.exp(z - c) for z in logits))
    return [z - lse for z in logits]               # log probs, no overflow

def cross_entropy_stable(true_class, logits):
    log_probs = log_softmax_stable(logits)
    return -log_probs[true_class]                  # never calls log(0)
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
| Compara con backprop | `check_gradient(analytical, numerical)` |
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

## Precisión mixta con loss scaling
type: flow
from: phases/01-math-foundations/13-numerical-stability/docs/en.md

1. **Master weights**: conserva una copia float32 de los pesos.
2. **Forward pass**: correlo en float16 por velocidad.
3. **Loss**: calcúlalo en float32 para prevenir overflow.
4. **Scale**: multiplica el loss por un factor, por ejemplo 1024.
5. **Backward pass**: correrlo en float16. Los gradientes son 1024x más grandes.
6. **Unscale**: divide los gradientes por 1024 antes del update.
7. **Update**: cambia los master weights float32.
8. **Scale dinámico**: empieza en 65536. Divídelo entre 2 con inf. Dúplalo tras N pasos limpios.

## Bugs numéricos
type: troubleshooting
from: phases/01-math-foundations/13-numerical-stability/docs/en.md, phases/01-math-foundations/13-numerical-stability/code/numerical.py

| Síntoma | Causa | Arreglo |
|---|---|---|
| El loss es NaN tras unos epochs | Logits demasiado grandes, softmax hizo overflow | Softmax estable, LR más bajo, clip de gradientes |
| El loss se queda en log(num_classes) | Outputs casi uniformes, sin aprendizaje | Revisa labels, loss y ReLUs muertos |
| Accuracy de val 1-3% baja | Precisión mixta sin loss scaling | Loss scaling dinámico o bfloat16 |
| Norma de gradiente 0.0 en algunas capas | ReLUs muertos o underflow de float16 | LeakyReLU o GELU, scaling de gradientes |
| Los resultados difieren entre GPUs | La suma float no es asociativa | `torch.use_deterministic_algorithms(True)` |
| `exp()` devuelve inf en el loss | Logits crudos sin sustraer el máximo | `torch.nn.functional.log_softmax()` |
| Diverge tras cambiar a float16 | Gradientes bajo 6e-8, valores sobre 65,504 | AMP con loss scaling, o bfloat16 |
| Varianza incorrecta con valores grandes | Cancelación catastrófica | `welford_variance` o centra los datos |

## Perillas y umbrales
type: defaults
from: phases/01-math-foundations/13-numerical-stability/docs/en.md, phases/01-math-foundations/10-dimensionality-reduction/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `h` del gradient check | 1e-5 | Rango típico 1e-5 a 1e-7 |
| Gradient check aprueba | 1e-7 | Sobre 1e-3 algo está mal |
| `max_norm` | 1.0 | Transformers. 0.5 para RL, 5.0 para redes simples |
| `epsilon` de LayerNorm | 1e-5 | Previene división por cero |
| Epsilon en log y división | 1e-8 | `log(x + 1e-8)` |
| Perplejidad de t-SNE | 5-50 | La lección usa 30 |
| `n_neighbors` de UMAP | 15 | Con `min_dist` 0.1 |
| Varianza acumulada de PCA | 0.95 | O un umbral 90-95% |

## Elige una distancia
type: command-table
from: phases/01-math-foundations/14-norms-and-distances/docs/en.md, phases/01-math-foundations/14-norms-and-distances/code/distances.py

| Comando | Qué hace |
|---|---|
| `cosine_similarity(a, b)` | Texto y embeddings. Ignora la magnitud |
| `dot_product(a, b)` | Recomendación. La magnitud codifica popularidad |
| `l2_distance(a, b)` | Píxeles y datos espaciales a escala comparable |
| `l1_distance(a, b)` | Features dispersas de alta dim. Robusto a outliers |
| `linf_distance(a, b)` | Desviación peor caso en una dimensión |
| `mahalanobis_distance(x, y, cov_matrix)` | Outliers con features correlacionadas |
| `jaccard_similarity(set_a, set_b)` | Sets y tags. IoU para segmentación |
| `edit_distance(s1, s2)` | Strings. Inserta, borra o sustituye |

## Reduce dimensiones
type: concepts
from: phases/01-math-foundations/10-dimensionality-reduction/docs/en.md, phases/01-math-foundations/10-dimensionality-reduction/code/dim_reduction.py

- **Maldición de la dimensionalidad**: a 1000 dimensiones el ratio de distancia max/min es ~1.02.
- **PCA**: centra, covarianza, `np.linalg.eigh`, ordena por eigenvalue, conserva los top k.
- **Ratio explicado**: un eigenvalue dividido por la suma de todos los eigenvalues.
- **Elige k**: conserva 90-95% de la varianza, encuentra el codo, o barre k en la tarea.
- **Error de reconstrucción**: la suma de los eigenvalues descartados. Un error alto marca un outlier.
- **t-SNE**: conserva vecinos locales. Estocástico y $O(n^2)$. Los gaps de cluster no significan nada.
- **UMAP**: más rápido que t-SNE. Conserva más estructura global.
- **Kernel PCA**: PCA en un espacio de features kernel. RBF separa círculos concéntricos.

## Preguntas
type: qa
from: phases/01-math-foundations/13-numerical-stability/docs/en.md, phases/01-math-foundations/14-norms-and-distances/docs/en.md, phases/01-math-foundations/09-information-theory/docs/en.md

- **¿Por qué sustraer el máximo?** El término más grande se vuelve exp(0) = 1. La suma es al menos 1.
- **¿Por qué bfloat16 para entrenamiento?** Tiene el rango de float32. El loss scaling usualmente no es necesario.
- **¿Por qué minimizar cross-entropy?** Equivale a negative log-likelihood. H(P) es constante.
- **¿Por qué KL no es una distancia?** No es simétrica y falla la desigualdad triangular.
- **¿Por qué Wasserstein para GANs?** Da gradientes cuando las distribuciones no se solapan.
- **¿Por qué L1 da pesos dispersos?** Los contornos del loss tocan el rombo L1 en una esquina.
- **¿Por qué diferencias centradas?** El error es $O(h^2)$. Las diferencias forward dan $O(h)$.

## Consejos
type: tips
from: phases/01-math-foundations/13-numerical-stability/docs/en.md, phases/01-math-foundations/14-norms-and-distances/docs/en.md

- No compares floats con `==`. Usa `math.isclose()`.
- Checa nan e inf tras cada forward pass mientras depuras: `math.isfinite(x)`.
- Clamp los inputs a exp: `exp(clamp(x, -80, 80))`.
- Clip por norma con `torch.nn.utils.clip_grad_norm_()`. Mantiene la dirección del gradiente.
- Checa cada capa o loss nuevo con `torch.autograd.gradcheck()`.
- Con embeddings normalizados L2, coseno y producto punto dan el mismo resultado.