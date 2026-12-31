---
name: skill-information-theory
description: Aplica conceptos de teoría de la información a funciones de pérdida, evaluación de modelos y selección de características
version: 1.0.0
phase: 1
lesson: 9
tags: [information-theory, entropy, loss-functions]
---

# Teoría de la información para ML

Cuándo usar entropía, entropía cruzada, divergencia KL y información mutua en sistemas de aprendizaje automático.

## Lista de comprobación para decidir

1. ¿Mides la incertidumbre de una sola distribución? Usa la **entropía**.
2. ¿Mides qué tan bien aproxima un modelo las etiquetas verdaderas? Usa la **entropía cruzada** (es tu pérdida de clasificación).
3. ¿Mides la distancia entre dos distribuciones? Usa la **divergencia KL**.
4. ¿Compruebas si dos variables están relacionadas? Usa la **información mutua**.
5. ¿Informas de la calidad de un modelo de lenguaje? Usa la **perplejidad** (el exponencial de la entropía cruzada).
6. ¿Destilas un modelo en otro? Minimiza la **divergencia KL** del profesor al estudiante.

## Cuándo usar cada medida

| Medida | Fórmula | Caso de uso | Aplicación en ML |
|---|---|---|---|
| Entropía H(P) | -sum(p log p) | ¿Cuánto de incierta es esta distribución? | Complejidad de los datos, modelos de máxima entropía |
| Entropía cruzada H(P,Q) | -sum(p log q) | ¿Qué tan bueno es el modelo Q prediciendo la P verdadera? | Pérdida de clasificación, pérdida de modelo de lenguaje |
| Divergencia KL D(P\|\|Q) | sum(p log(p/q)) | ¿Cuánto difieren P y Q? | Pérdida del VAE (ELBO), destilación de conocimiento, RLHF |
| Información mutua I(X;Y) | H(X) - H(X\|Y) | ¿Cuánto nos dice Y sobre X? | Selección de características, aprendizaje de representaciones |
| Perplejidad | exp(H(P,Q)) o 2^H | ¿Cuánto de confundido está el modelo? | Evaluación de modelos de lenguaje |
| Entropía condicional H(X\|Y) | -sum(p(x,y) log p(x\|y)) | Incertidumbre restante en X tras conocer Y | Informatividad de una característica |

## Relaciones clave

```
Cross-entropy  = Entropy + KL divergence
H(P, Q)        = H(P)   + D_KL(P || Q)

Since H(P) is constant during training:
  Minimizing cross-entropy = Minimizing KL divergence

Mutual information = Entropy - Conditional entropy
I(X; Y) = H(X) - H(X|Y) = H(Y) - H(Y|X)

Perplexity = exp(cross-entropy in nats)
           = 2^(cross-entropy in bits)
```

## Referencia rápida: fórmulas y unidades

| Fórmula | Bits (log base 2) | Nats (log base e) |
|---|---|---|
| Información: -log(p) | -log2(p) | -ln(p) |
| Entropía: -sum(p log p) | bits | nats |
| 1 nat = | 1.4427 bits | 1 nat |
| Valor por defecto de PyTorch | -- | nats |
| Artículos de teoría de la información | bits | -- |

## Interpretación de los valores

| Valor de entropía | Qué significa |
|---|---|
| 0 | Determinista. Un resultado tiene probabilidad 1. |
| log(n) | Máxima incertidumbre. Distribución uniforme sobre n resultados. |
| Baja | La distribución está concentrada. El modelo es seguro. |
| Alta | La distribución es plana. El modelo es incierto. |

| Valor de perplejidad | Calidad del modelo de lenguaje |
|---|---|
| 1 | Predicción perfecta (nunca ocurre en la práctica) |
| 10 | Elegir entre ~10 tokens igual de probables de media |
| 50 | Nivel de GPT-2 en benchmarks estándar |
| < 10 | Lo mejor del estado del arte para dominios bien representados |

## Errores comunes

- Calcular la divergencia KL y tratarla como simétrica. D_KL(P||Q) != D_KL(Q||P). Para una medida simétrica, usa la divergencia de Jensen-Shannon: JS = 0.5 * KL(P||M) + 0.5 * KL(Q||M) con M = 0.5*(P+Q).
- Olvidar que la entropía cruzada con etiquetas one-hot se simplifica a -log(p_true_class). No hace falta sumar sobre todas las clases cuando la distribución verdadera es one-hot.
- Usar log en base 2 en el código pero informar de nats (o al revés). PyTorch usa logaritmo natural por defecto. Multiplica por log2(e) = 1.4427 para convertir nats a bits.
- Calcular la entropía de un evento vacío o de probabilidad cero. Convención: 0 * log(0) = 0, porque lim(p->0) p*log(p) = 0.
- Comparar perplejidad entre vocabularios distintos. Un modelo con tamaño de vocabulario 50k y perplejidad 30 no es directamente comparable con uno de tamaño 10k y perplejidad 30.

## Dónde aparece cada concepto en ML en producción

| Concepto | Dónde se ve |
|---|---|
| Pérdida de entropía cruzada | Todo modelo de clasificación (nn.CrossEntropyLoss) |
| Divergencia KL | ELBO del VAE, recorte en PPO, destilación de conocimiento |
| Regularización por entropía | Bono de exploración en RL (más entropía = más exploración) |
| Información mutua | Selección de características, pérdida InfoNCE (aprendizaje contrastivo) |
| Perplejidad | Benchmarks de modelos de lenguaje (menor = mejor) |
| Suavizado de etiquetas | Sustituye one-hot por objetivos suaves, reduce la confianza excesiva de la entropía cruzada |
| Escalado de temperatura | Divide los logits por T antes de la softmax, controla la entropía de la salida |
