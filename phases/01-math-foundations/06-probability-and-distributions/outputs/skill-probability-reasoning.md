---
name: skill-probability-reasoning
description: Elige la distribución de probabilidad adecuada para un problema de ML dado
version: 1.0.0
phase: 1
lesson: 6
tags: [probability, distributions, modeling]
---

# Selección de distribuciones de probabilidad

Cómo elegir la distribución adecuada al modelar datos, diseñar funciones de pérdida o fijar prioris.

## Lista de comprobación para decidir

1. ¿El resultado es discreto (categorías, conteos) o continuo (mediciones, puntuaciones)?
2. ¿El resultado está acotado (p. ej. [0, 1]) o no?
3. ¿Cuántos resultados posibles hay? ¿Dos? ¿k? ¿Infinitos?
4. ¿Los datos son simétricos o sesgados?
5. ¿Los eventos son independientes o están correlacionados?
6. ¿Modelas una tasa, un conteo, una proporción o una medición?

## Árbol de decisión de distribuciones

```
Is the variable discrete?
  Yes --> Only 2 outcomes? --> Bernoulli (p)
     |    k outcomes, one trial? --> Categorical (p1...pk)
     |    k outcomes, n trials? --> Multinomial (n, p1...pk)
     |    Count of successes in n trials? --> Binomial (n, p)
     |    Count of events per interval? --> Poisson (lambda)
     |    Count of trials until first success? --> Geometric (p)
     |    Count of trials until r successes? --> Negative Binomial (r, p)
  No --> Symmetric, bell-shaped? --> Normal (mu, sigma)
     |   Positive values, right-skewed? --> Log-normal or Exponential
     |   Bounded in [0, 1]? --> Beta (alpha, beta)
     |   Positive values, flexible shape? --> Gamma (alpha, beta)
     |   Time between events? --> Exponential (lambda)
     |   Heavy tails needed? --> Student's t (nu) or Cauchy
     |   Multivariate, bell-shaped? --> Multivariate Normal
     |   On a simplex (sums to 1)? --> Dirichlet (alpha)
```

## De escenarios reales de ML a distribuciones

| Escenario | Distribución | Parámetros |
|---|---|---|
| Salida de clasificación binaria | Bernoulli | p = sigmoid(logit) |
| Salida de clasificación multiclase | Categorical | p = softmax(logits) |
| Predicción de tokens en modelos de lenguaje | Categorical sobre el vocabulario | p de la softmax |
| Intensidad de píxel (normalizada) | Beta o Uniform [0, 1] | Depende de las estadísticas de la imagen |
| Conteo de palabras en un documento | Poisson | lambda = media de palabras |
| Tiempo entre peticiones de usuario | Exponential | lambda = tasa de peticiones |
| Error de medición | Normal | mu = 0, sigma según los datos |
| Inicialización de pesos | Normal o Uniform | reglas de Kaiming/Xavier |
| Priori del espacio latente en VAE | Normal estándar | mu = 0, sigma = 1 |
| Priori bayesiano sobre proporciones | Beta | alpha, beta según la creencia |
| Priori bayesiano sobre pesos de categorías | Dirichlet | vector alpha |
| Ruido en objetivos de regresión | Normal | mu = 0, sigma estimado |
| Regresión robusta a valores atípicos | Student's t | grados de libertad bajos |
| Modelado de duración o vida útil | Weibull o Gamma | forma y escala |
| Distribución de temas por documento (LDA) | Dirichlet | alpha < 1 para dispersión |

## Cuándo las distribuciones fallan

- Usar Normal cuando los datos tienen un límite inferior duro (p. ej. precios, distancias). La normal asigna probabilidad distinta de cero a valores negativos. Usa log-normal o gamma.
- Usar Poisson cuando la varianza difiere de la media. Poisson supone media = varianza. Si la varianza > la media, usa binomial negativa.
- Usar Bernoulli en problemas multiclase. Bernoulli es estrictamente binaria. Usa categorical para k > 2.
- Suponer independencia cuando las observaciones están correlacionadas. Las series temporales, los datos espaciales y los datos agrupados violan la independencia. Usa modelos autorregresivos o jerárquicos.

## Errores comunes

- Confundir los valores de la FDP con probabilidades. Una FDP puede superar 1. La probabilidad sale de integrar la FDP sobre un intervalo.
- Olvidar que las salidas de softmax son probabilidades categorical, no probabilidades Bernoulli independientes. Suman 1 por construcción.
- Usar un priori uniforme cuando tienes conocimiento del dominio. Los prioris informativos reducen la varianza sin sesgar el resultado si se eligen bien.
- Tratar log-probabilidades como probabilidades. Las log-probabilidades son siempre negativas (o cero). No suman 1.

## Referencia rápida: propiedades de las distribuciones

| Distribución | Soporte | Media | Varianza | Propiedad clave |
|---|---|---|---|---|
| Bernoulli(p) | {0, 1} | p | p(1-p) | La discreta más simple |
| Binomial(n, p) | {0..n} | np | np(1-p) | Suma de n Bernoulli |
| Poisson(lam) | {0, 1, 2, ...} | lam | lam | Media = varianza |
| Normal(mu, s^2) | (-inf, inf) | mu | s^2 | Máxima entropía para media/varianza dadas |
| Exponential(lam) | [0, inf) | 1/lam | 1/lam^2 | Sin memoria |
| Beta(a, b) | [0, 1] | a/(a+b) | ab/((a+b)^2(a+b+1)) | Conjugada de Binomial |
| Gamma(a, b) | (0, inf) | a/b | a/b^2 | Conjugada de Poisson |
| Dirichlet(alpha) | Simplex | alpha_i/sum | (ver fórmula) | Conjugada de Categorical |
