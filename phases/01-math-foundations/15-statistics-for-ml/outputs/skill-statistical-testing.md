---
name: skill-statistical-testing
description: Elige la prueba estadística adecuada para comparar modelos de ML y evaluar experimentos
version: 1.0.0
phase: 1
lesson: 15
tags: [statistics, hypothesis-testing, model-comparison]
---

# Pruebas estadísticas para ML

Cómo elegir la prueba adecuada al comparar modelos, ejecutar experimentos A/B o validar resultados.

## Lista de comprobación para decidir

1. ¿Qué comparas? ¿Medias, proporciones, distribuciones o correlaciones?
2. ¿Cuántos grupos? ¿Una muestra frente a una referencia, dos grupos o varios?
3. ¿Las observaciones están emparejadas (mismo conjunto de prueba, mismos folds) o son independientes?
4. ¿Los datos se distribuyen normalmente? Si n < 30 y no son claramente normales, usa pruebas no paramétricas.
5. ¿Los datos son continuos, ordinales o categóricos?
6. ¿Cuántas pruebas ejecutas? Aplica corrección si haces más de una.

## Árbol de decisión

```text
Comparing means?
  Two groups?
    Paired (same data splits)? --> Paired t-test (or Wilcoxon signed-rank if non-normal)
    Independent? --> Welch's t-test (or Mann-Whitney U if non-normal)
  Multiple groups?
    Paired? --> Repeated measures ANOVA (or Friedman test)
    Independent? --> One-way ANOVA (or Kruskal-Wallis)

Comparing proportions?
  Two groups? --> Chi-squared test or Fisher's exact test (small n)
  Multiple groups? --> Chi-squared test

Comparing distributions?
  Is one distribution a reference? --> Kolmogorov-Smirnov test
  Are both empirical? --> Two-sample KS test

Measuring association?
  Both continuous, roughly normal? --> Pearson correlation
  Ordinal or non-normal? --> Spearman rank correlation
  Categorical x Categorical? --> Chi-squared test of independence

Running many tests?
  Apply Bonferroni correction: alpha_adjusted = alpha / number_of_tests
  Or use Holm-Bonferroni (less conservative, still controls family-wise error)
```

## Cuándo usar cada prueba

| Prueba | Tipo de datos | Supuestos | Caso de uso en ML |
|---|---|---|---|
| t-test pareado | Continuos, emparejados | Diferencias normales | Comparar 2 modelos en los mismos splits de k-fold |
| Wilcoxon signed-rank | Continuos/ordinales, emparejados | Ninguno (no paramétrica) | Comparar 2 modelos, k pequeño (5-10 folds) |
| t-test de Welch | Continuos, independientes | Aproximadamente normales | Comparar un modelo en dos conjuntos de datos separados |
| Mann-Whitney U | Continuos/ordinales, independientes | Ninguno | Comparar distribuciones de latencia |
| ANOVA | Continuos, 3+ grupos | Normalidad, varianza igual | Comparar varias arquitecturas de modelo |
| Kruskal-Wallis | Continuos/ordinales, 3+ grupos | Ninguno | Comparar varios modelos, métricas no normales |
| Chi-cuadrado | Conteos categóricos | Conteo esperado >= 5 | Comparar distribuciones de clases, matrices de confusión |
| Fisher exacto | Conteos categóricos | Muestras pequeñas | Comparación de eventos raros |
| Prueba KS | Continuos | Ninguno | Comprobar si las predicciones siguen la distribución esperada |
| IC por bootstrap | Cualquier estadístico | Ninguno | Intervalo de confianza para AUC, F1, cualquier métrica |
| Prueba de McNemar | Binarios emparejados | Ninguno | Comparar dos clasificadores en el mismo conjunto de prueba |

## Receta para comparar modelos

1. Define la métrica y el nivel de significación (alpha = 0.05) antes de ejecutar los experimentos.
2. Ejecuta ambos modelos con los mismos splits de validación cruzada k-fold (k = 5 o 10).
3. Recoge las puntuaciones emparejadas: (a_1, b_1), (a_2, b_2), ..., (a_k, b_k).
4. Calcula las diferencias: d_i = b_i - a_i.
5. Ejecuta la prueba pareada (Wilcoxon para k <= 10, t-test pareado para k > 10 o diferencias normales).
6. Informa de: p-valor, diferencia media, intervalo de confianza al 95%, tamaño del efecto (d de Cohen).
7. Si p < alpha Y el tamaño del efecto es relevante, la diferencia es real y merece actuar en consecuencia.

## Errores comunes

- Usar una prueba independiente cuando los datos están emparejados. Si ambos modelos se evaluaron en los mismos folds de prueba, debes usar una prueba pareada. Las pruebas independientes tiran el emparejamiento y pierden potencia estadística.
- Informar de p < 0.05 sin tamaño del efecto. Una mejora de exactitud estadísticamente significativa del 0.1% no merece desplegarse. Calcula siempre la d de Cohen o la diferencia media cruda.
- Comparar modelos con conjuntos de prueba distintos. El conjunto de prueba DEBE ser idéntico para ambos modelos. Conjuntos distintos hacen la comparación carente de sentido.
- Ejecutar 20 comparaciones e informar de la mejor sin corrección de Bonferroni. Con 20 pruebas y alpha = 0.05, esperas 1 falso positivo por azar.
- Usar exactitud con datos desbalanceados. Con una clase mayoritaria del 99%, un clasificador trivial alcanza el 99%. Usa F1, AUC de precisión-recall o el coeficiente de correlación de Matthews.
- Tratar los folds de validación cruzada como muestras independientes. Comparten datos de entrenamiento, lo que viola el supuesto de independencia. El t-test de muestras remuestreadas corregido tiene esto en cuenta.

## Referencia rápida: interpretación del tamaño del efecto

| d de Cohen | Interpretación |
|---|---|
| 0.2 | Efecto pequeño |
| 0.5 | Efecto medio |
| 0.8 | Efecto grande |
| > 1.0 | Efecto muy grande |

| Qué informar | Por qué |
|---|---|
| p-valor | ¿Es real la diferencia? |
| Intervalo de confianza | ¿Cuán grande puede ser la diferencia? |
| Tamaño del efecto (d de Cohen) | ¿Es relevante la diferencia? |
| Tamaño de muestra (n o k folds) | ¿Podemos fiarnos del resultado? |
