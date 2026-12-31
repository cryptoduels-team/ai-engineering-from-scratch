---
id: probability-statistics
title: Probability and Statistics for ML
code: PS
subtitle: Distribuciones, Bayes, pruebas, remuestreo bootstrap, muestreo a partir de logits y cadenas de Markov en Python y SciPy.
hue: 160
sources: phases/01-math-foundations/06-probability-and-distributions, phases/01-math-foundations/07-bayes-theorem, phases/01-math-foundations/15-statistics-for-ml, phases/01-math-foundations/16-sampling-methods, phases/01-math-foundations/22-stochastic-processes
source_hash: 229da09316216de4
---

## De logits a un token
type: architecture
from: phases/01-math-foundations/16-sampling-methods/docs/en.md, phases/01-math-foundations/16-sampling-methods/code/sampling.py

```arch
node | logits | 1,1 | Logits | uno por token
node | temp | 2,1 | Temperatura | divide por T
node | soft | 3,1 | Softmax | restar el máximo primero
node | topk | 1,2 | Top-k | conservar k, renormalizar
node | topp | 2,2 | Top-p | conjunto menor con cumsum >= p
node | pick | 3,2 | Muestreo | sample_from_probs
edge | logits | temp |
edge | temp | soft |
edge | soft | topk | probabilidades
edge | topk | topp | luego
edge | topp | pick |
```

## Test A/B bayesiano
type: flow
from: phases/01-math-foundations/07-bayes-theorem/docs/en.md, phases/01-math-foundations/07-bayes-theorem/code/bayes.py

1. **Prior**: empieza cada variante en Beta(1, 1). Es uniforme.
2. **Datos**: A recibe 50 clics en 1000 vistas. B recibe 65 clics en 1000 vistas.
3. **Actualización**: `beta_update(alpha, beta_param, successes, failures)` suma los conteos.
4. **Posteriores**: A es Beta(51, 951), media 0.051. B es Beta(66, 936), media 0.066.
5. **Monte Carlo**: extrae 100,000 muestras de cada una. P(B > A) es la fracción donde B gana.
6. **Decidir**: lanza B si supera 0.95. Lanza A si queda por debajo de 0.05. En cualquier otro caso, junta más datos.

## Tareas en código
type: task-table
span: 2
from: phases/01-math-foundations/07-bayes-theorem/docs/en.md, phases/01-math-foundations/07-bayes-theorem/code/bayes.py, phases/01-math-foundations/15-statistics-for-ml/code/statistics.py, phases/01-math-foundations/06-probability-and-distributions/code/probability.py

| Tarea | Código |
|---|---|
| Posterior de un test | `bayes(prior=0.0001, likelihood=0.99, false_positive_rate=0.01)` |
| Repetir el test | `sequential_bayes(prior, likelihood, false_positive_rate, num_tests)` |
| Filtro de spam con suavizado add-one | `NaiveBayes(smoothing=1.0)` y luego `classifier.train(train_docs, train_labels)` |
| Pérdida desde logits | `cross_entropy_loss(logits, target_index)` |
| Intervalo de confianza bootstrap | `bootstrap_statistic(data, stat_func, n_bootstrap=5000, ci=95)` |
| t-test de Welch, t-test emparejado | `two_sample_ttest(data1, data2)`, `paired_ttest(data1, data2)` |
| Tamaño de efecto | `cohens_d(data1, data2)` y luego `interpret_cohens_d(d)` |
| Corregir muchos tests | `bonferroni_correction(p_values, alpha=0.05)` |

## Muestrea desde cero
type: annotated-code
lang: python
from: phases/01-math-foundations/16-sampling-methods/docs/en.md, phases/01-math-foundations/16-sampling-methods/code/sampling.py

```python
x = sample_exponential_inverse_cdf(lam)  # -log(u) / lam
x = rejection_sample(target_pdf, proposal_sample, proposal_pdf, M)  # tasa de aceptación 1/M
est = importance_sampling_estimate(f, target_pdf, proposal_pdf, proposal_sample, n)
idx = temperature_sample(logits, temperature)  # z / T, luego softmax
idx = top_k_sample(logits, k)  # conserva los k logits mayores
idx = top_p_sample(logits, p)  # para cuando cumsum >= p
z = reparam_sample(mu, sigma)  # mu + sigma * epsilon
y = gumbel_softmax_sample(log_probs, temperature)  # one-hot suave
```

## Llamadas a la biblioteca
type: annotated-code
lang: python
from: phases/01-math-foundations/06-probability-and-distributions/docs/en.md, phases/01-math-foundations/16-sampling-methods/docs/en.md, phases/01-math-foundations/22-stochastic-processes/docs/en.md

```python
normal = stats.norm(loc=0, scale=1)
normal.cdf(1.96)  # P(X < 1.96)
normal.ppf(0.975)  # CDF inversa
samples = normal.rvs(size=10000)
probs = softmax(logits)  # de scipy.special
rng = np.random.default_rng(42)
token = rng.choice(len(logits), p=probs)
distribution = distribution @ P  # método de potencias, repetir 100 veces
eigenvalues = np.linalg.eigvals(P)
spectral_gap = 1 - sorted(np.abs(eigenvalues))[-2]  # tiempo de mezcla cerca de 1/gap
```

## Fórmulas clave
type: concepts
from: phases/01-math-foundations/06-probability-and-distributions/docs/en.md, phases/01-math-foundations/07-bayes-theorem/docs/en.md, phases/01-math-foundations/15-statistics-for-ml/docs/en.md, phases/01-math-foundations/16-sampling-methods/docs/en.md, phases/01-math-foundations/22-stochastic-processes/docs/en.md

- **Bayes**: $P(A \mid B) = \frac{P(B \mid A) \cdot P(A)}{P(B)}$. $P(B)$ es el normalizador.
- **Varianza**: $\mathrm{Var}(X) = \mathbb{E}[X^2] - (\mathbb{E}[X])^2$. La varianza muestral divide por $n-1$.
- **Softmax con T**: $p_i = \exp(z_i / T) / \sum_j \exp(z_j / T)$.
- **Suavizado de Laplace**: suma 1 a cada conteo y el tamaño del vocabulario al total.
- **Actualización de Beta**: prior Beta(a, b) con s éxitos y f fracasos da Beta(a + s, b + f).
- **Peso de importancia**: $w(x) = p(x) / q(x)$. Media de $f(x_i) \, w(x_i)$ sobre $x_i \sim q$.
- **Metropolis-Hastings**: acepta con $\min(1, a)$. Una propuesta simétrica da $a = p(x') / p(x)$.
- **Langevin**: $x_{t+1} = x_t - dt \, \nabla U(x_t) + \sqrt{2 T \, dt} \, z_t$.

## Distribuciones
type: command-table
from: phases/01-math-foundations/06-probability-and-distributions/docs/en.md, phases/01-math-foundations/07-bayes-theorem/docs/en.md, phases/01-math-foundations/16-sampling-methods/docs/en.md, phases/01-math-foundations/22-stochastic-processes/docs/en.md

| Comando | Qué hace |
|---|---|
| Bernoulli | Media p, varianza p(1-p). Clasificación binaria |
| Categórica | Probabilidades suman 1. Salida de softmax |
| Poisson | Media y varianza ambas lambda. Conteo de eventos |
| Uniforme(0, 1) | E[U]=0.5, Var(U)=1/12. Arranque del muestreador |
| Normal | 68%, 95%, 99.7% dentro de 1, 2, 3 sigma |
| Beta(a, b) | Media a/(a+b). Prior conjugada de Bernoulli |
| Exponencial | CDF inversa: x = -ln(u) / lambda |
| Movimiento browniano | B(t) normal, media 0 y varianza t |

## Elige un test
type: command-table
from: phases/01-math-foundations/15-statistics-for-ml/docs/en.md

| Comando | Qué hace |
|---|---|
| t-test de una muestra | Media contra mu_0. Grados de libertad n - 1 |
| t-test de Welch | Dos grupos independientes. Sin supuesto de varianzas iguales |
| t-test emparejado | Mismos folds para ambos modelos. d_i contra 0 |
| Ji-cuadrado | Frecuencias observadas contra esperadas |
| Mann-Whitney U | Dos grupos sin supuesto de normalidad |
| Wilcoxon de rangos con signo | Datos emparejados. Bien para 5 o 10 folds |
| Spearman rho | Relación monotónica entre rangos. Robusto a valores atípicos |
| Bootstrap | Cualquier métrica. IC 95% por percentil 2.5 y 97.5 |

## Números y valores por defecto
type: defaults
from: phases/01-math-foundations/07-bayes-theorem/docs/en.md, phases/01-math-foundations/15-statistics-for-ml/docs/en.md, phases/01-math-foundations/15-statistics-for-ml/code/statistics.py, phases/01-math-foundations/16-sampling-methods/docs/en.md

| Ajuste | Defecto | Nota |
|---|---|---|
| Nivel de significancia alpha | 0.05 | rechaza H0 cuando p queda por debajo |
| z para un intervalo del 95% | 1.96 | x_bar más o menos z por s / sqrt(n) |
| `n_bootstrap` | 5000 | el rango de la lección va de 1000 a 10000 |
| Tamaño muestral del TCL | n >= 30 | usa n >= 100 con datos sesgados |
| Cohen's d, efecto grande | 0.8 | 0.2 pequeño, 0.5 medio |
| Aceptación de MH, propuesta gaussiana | 0.234 | dimensiones altas |
| `k` de Top-k | 40 | ajuste típico |
| Temperatura con top-p | 0.7 + top-p 0.9 | uso general |

## Solución de problemas
type: troubleshooting
from: phases/01-math-foundations/06-probability-and-distributions/docs/en.md, phases/01-math-foundations/07-bayes-theorem/docs/en.md, phases/01-math-foundations/15-statistics-for-ml/docs/en.md, phases/01-math-foundations/16-sampling-methods/docs/en.md, phases/01-math-foundations/22-stochastic-processes/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| exp(102) desborda en softmax | Logits grandes | Resta antes el logit máximo |
| Probabilidad de secuencia 0.0 | Underflow tras ~30 términos | Suma log probabilidades |
| Puntaje de Naive Bayes 0 | Palabra no vista, conteo MLE 0 | Suavizado Laplace add-one |
| Un test del 99% da ~1% enfermo | El prior raro manda | Usa la tasa base. Corre un segundo test |
| Uno de 20 tests es significativo | 64% de probabilidad de falso positivo | Bonferroni: alpha / m |
| Valor p minúsculo en una ganancia del 0.03% | n muy grande | Reporta también el tamaño de efecto |
| Cadena MH atascada o lenta | Escala de propuesta demasiado grande o chica | Ajusta hacia ~23% de aceptación |
| Unas pocas muestras mandan la estimación | La propuesta q está lejos de p | Auto-normaliza los pesos |

## Preguntas
type: qa
from: phases/01-math-foundations/15-statistics-for-ml/docs/en.md, phases/01-math-foundations/16-sampling-methods/docs/en.md, phases/01-math-foundations/22-stochastic-processes/docs/en.md, phases/01-math-foundations/07-bayes-theorem/docs/en.md

- **¿El valor p es la probabilidad de que H0 sea verdad?** No. Es P(datos tan extremos dados H0).
- **¿Qué significa un IC del 95%?** El 95% de los intervalos de experimentos repetidos contiene la media verdadera.
- **¿Por qué el truco de reparametrización?** Muestrear bloquea gradientes. z = mu + sigma * epsilon es diferenciable.
- **¿Por qué top-p sobre top-k?** Top-p adapta el conjunto de candidatos a la confianza del modelo.
- **¿Cuánto tarda una cadena en mezclar?** Una brecha espectral de 0.2 necesita ~5 pasos. 0.01 necesita ~100.
- **¿Cómo se relaciona MAP con la regularización?** Un prior gaussiano es L2. Un prior Laplace es L1.

## Consejos
type: tips
from: phases/01-math-foundations/15-statistics-for-ml/docs/en.md, phases/01-math-foundations/16-sampling-methods/docs/en.md, phases/01-math-foundations/22-stochastic-processes/docs/en.md

- Evalúa ambos modelos en el mismo conjunto de prueba y los mismos folds.
- Reporta el valor p y el tamaño de efecto juntos.
- El error Monte Carlo es O(1 / sqrt(N)) en cualquier dimensión.
- Descarta muestras de burn-in. Corre varias cadenas desde inicios distintos.
- Un paseo aleatorio se deriva ~sqrt(n) del origen tras n pasos.
- Usa T = 0.0 (greedy) para respuestas factuales y tareas determinísticas.
