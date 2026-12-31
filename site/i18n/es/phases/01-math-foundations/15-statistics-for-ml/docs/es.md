# Estadística para el aprendizaje automático

> La estadística es cómo sabes si tu modelo realmente funciona o simplemente tuvo suerte.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 1, Lecciones 06 (Probabilidad y distribuciones), 07 (Teorema de Bayes)
**Tiempo:** ~120 minutos

## Objetivos de Aprendizaje

- Calcular estadística descriptiva, correlación de Pearson/Spearman y matrices de covarianza desde cero
- Realizar pruebas de hipótesis (prueba t, chi-cuadrado) e interpretar correctamente los p-valores y los intervalos de confianza
- Usar remuestreo bootstrap para construir intervalos de confianza para cualquier métrica sin supuestos distribucionales
- Distinguir la significancia estadística de la significancia práctica usando medidas del tamaño del efecto

## El Problema

Entrenaste dos modelos. El modelo A obtiene 0.87 en tu conjunto de prueba. El modelo B obtiene 0.89. Despliegas el modelo B. Tres semanas después, las métricas de producción son peores que antes. ¿Qué ocurrió?

El modelo B en realidad no superaba al modelo A. La diferencia de 0.02 era ruido. Tu conjunto de prueba era demasiado pequeño, o la varianza demasiado alta, o ambas cosas. Desplegaste aleatoriedad disfrazada de mejora.

Esto ocurre constantemente. Cambios bruscos en los leaderboard de Kaggle. Artículos que no se pueden reproducir. Pruebas A/B que declaran ganadores basándose en unos pocos cientos de muestras. La causa raíz es siempre la misma: alguien se saltó la estadística.

La estadística te da las herramientas para distinguir la señal del ruido. Te dice cuándo una diferencia es real, cuánta confianza deberías tener y cuántos datos necesitas antes de poder confiar en un resultado. Cada pipeline de ML, cada comparación de modelos, cada experimento necesita estadística. Sin ella, estás adivinando.

## El Concepto

### Estadística descriptiva: resumir tus datos

Antes de modelar cualquier cosa, necesitas saber cómo se ven tus datos. La estadística descriptiva comprime un conjunto de datos en unos pocos números que capturan su forma.

**Las medidas de tendencia central** responden a "¿dónde está el centro?"

```
Media:    suma de todos los valores / conteo
          mu = (1/n) * sum(x_i)

Mediana:  valor del centro cuando se ordenan
          Robusta a valores atípicos. Con [1, 2, 3, 4, 1000], la media es 202
          pero la mediana es 3.

Moda:     valor más frecuente
          Útil para datos categóricos. En datos continuos, rara vez aporta.
```

La media es el punto de equilibrio. La mediana es la marca de la mitad. Cuando divergen, tu distribución está sesgada. Las distribuciones de ingresos tienen $\text{media} \gg \text{mediana}$ (asimetría derecha por los multimillonarios). Las distribuciones de pérdida durante el entrenamiento a menudo tienen $\text{media} \ll \text{mediana}$ (asimetría izquierda por las muestras fáciles).

**Las medidas de dispersión** responden a "¿qué tan dispersos están los datos?"

```
Varianza:      desviación cuadrática media respecto a la media
               sigma^2 = (1/n) * sum((x_i - mu)^2)

Desviación     raíz cuadrada de la varianza
típica:        sigma = sqrt(sigma^2)
               Mismas unidades que los datos, más interpretable.

Rango:         máximo - mínimo
               Sensible a valores atípicos. Casi nunca útil por sí solo.

IQR:           Q3 - Q1 (rango intercuartílico)
               El rango del 50% central de los datos.
               Robusto a valores atípicos. Útil para diagramas de caja y detección.
```

**Los percentiles** dividen los datos ordenados en 100 partes iguales. El percentil 25 (Q1) significa que el 25% de los valores quedan por debajo de ese punto. El percentil 50 es la mediana. El percentil 75 es Q3.

```
Para monitorear latencia:
  P50 = latencia mediana        (experiencia típica del usuario)
  P95 = percentil 95            (mala, pero no el peor caso)
  P99 = percentil 99            (latencia de cola, a veces 10x la mediana)
```

En ML, los percentiles te importan para la latencia de inferencia, las distribuciones de confianza de las predicciones y la comprensión de las distribuciones de error. Un modelo con un error promedio bajo pero un error P99 terrible puede ser inútil para aplicaciones de seguridad crítica.

**Estadística muestral vs poblacional.** Al calcular la varianza a partir de una muestra, divide por $(n-1)$ en lugar de $n$. Esta es la corrección de Bessel. Compensa el hecho de que tu media muestral no es la media poblacional verdadera. Con $n$ en el denominador, subestimas sistemáticamente la varianza verdadera. Con $(n-1)$, la estimación es insesgada.

```math
\begin{aligned}
\text{Varianza poblacional:} \quad \sigma^2 &= \frac{1}{N} \sum (x_i - \mu)^2 \\
\text{Varianza muestral:} \quad s^2 &= \frac{1}{n-1} \sum (x_i - \bar{x})^2
\end{aligned}
```

En la práctica: si $n$ es grande (miles de muestras), la diferencia es despreciable. Si $n$ es pequeño (decenas de muestras), importa.

### Correlación: cómo se mueven las variables juntas

La correlación mide la fuerza y la dirección de una relación lineal entre dos variables.

**El coeficiente de correlación de Pearson** mide la asociación lineal:

```
r = sum((x_i - x_bar)(y_i - y_bar)) / (n * s_x * s_y)

r = +1:  relación lineal positiva perfecta
r = -1:  relación lineal negativa perfecta
r =  0:  sin relación lineal (¡pero puede haber una no lineal!)

Rango: [-1, 1]
```

Pearson asume que la relación es lineal y que ambas variables están aproximadamente distribuidas de forma normal. Es sensible a los valores atípicos. Un solo punto extremo puede arrastrar $r$ de 0.1 a 0.9.

**La correlación de rangos de Spearman** mide la asociación monótona:

```
1. Reemplaza cada valor con su rango (1, 2, 3, ...)
2. Calcula la correlación de Pearson sobre los rangos

Spearman detecta cualquier relación monótona, no solo lineal.
Si y = x^3, Pearson da r < 1 pero Spearman da rho = 1.
```

**Cuándo usar cada una:**

```
Pearson:    Ambas variables continuas y aproximadamente normales.
            Te importa específicamente la relación lineal.
            Sin valores atípicos extremos.

Spearman:   Datos ordinales (clasificaciones, valoraciones).
            Los datos no siguen una distribución normal.
            Sospechas una relación monótona pero no lineal.
            Hay valores atípicos presentes.
```

**La regla de oro:** la correlación no implica causalidad. Las ventas de helados y las muertes por ahogamiento están correlacionadas porque ambas aumentan en verano. La exactitud de tu modelo y el número de parámetros están correlacionados, pero añadir parámetros no mejora automáticamente la exactitud (ver: sobreajuste).

### Matriz de Covarianza

La covarianza entre dos variables mide cómo varían juntas:

```
Cov(X, Y) = (1/n) * sum((x_i - x_bar)(y_i - y_bar))

Cov(X, Y) > 0:  X e Y tienden a aumentar juntos
Cov(X, Y) < 0:  cuando X aumenta, Y tiende a disminuir
Cov(X, Y) = 0:  sin co-movimiento lineal
```

Para $d$ características, la matriz de covarianza $C$ es una matriz $d \times d$ donde $C[i][j] = \mathop{\mathrm{Cov}}(\text{característica}_i, \text{característica}_j)$. Las entradas diagonales $C[i][i]$ son las varianzas de cada característica.

```
C = | Var(x1)      Cov(x1,x2)  Cov(x1,x3) |
    | Cov(x2,x1)  Var(x2)      Cov(x2,x3) |
    | Cov(x3,x1)  Cov(x3,x2)  Var(x3)     |

Propiedades:
  - Simétrica: C[i][j] = C[j][i]
  - Definida positiva: todos los autovalores >= 0
  - Diagonal = varianzas
  - Fuera de la diagonal = covarianzas
```

**Conexión con PCA.** PCA realiza la descomposición en autovalores de la matriz de covarianza. Los autovectores son las componentes principales (direcciones de máxima varianza). Los autovalores te indican cuánta varianza captura cada componente. Esto es exactamente lo que cubrió la Lección 10, pero ahora ves por qué la matriz de covarianza es lo correcto a descomponer: codifica todas las relaciones lineales por pares de tus datos.

**Conexión con la correlación.** La matriz de correlación es la matriz de covarianza de las variables estandarizadas (cada una dividida por su desviación estándar). La correlación normaliza la covarianza de modo que todos los valores caen en $[-1, 1]$.

### Pruebas de Hipótesis

La prueba de hipótesis es un marco para tomar decisiones bajo incertidumbre. Empiezas con una afirmación, recoges datos y determinas si los datos son consistentes con la afirmación.

**El planteamiento:**

```
Hipótesis nula (H0):        el supuesto por defecto, usualmente "sin efecto"
Hipótesis alternativa (H1): lo que intentas demostrar

Ejemplo:
  H0: El modelo A y el modelo B tienen la misma exactitud
  H1: El modelo B tiene más exactitud que el modelo A
```

**El p-valor** es la probabilidad de ver datos tan extremos como los que observaste, asumiendo que H0 es verdadera. NO es la probabilidad de que H0 sea verdadera. Este es el malentendido más común de toda la estadística.

```
p-valor = P(datos tan extremos | H0 es verdadera)

Si p-valor < alfa (típicamente 0.05):
    Rechaza H0. El resultado es "estadísticamente significativo".
Si p-valor >= alfa:
    No puedes rechazar H0. No tienes evidencia suficiente.
    Esto NO significa que H0 sea verdadera.
```

**Los intervalos de confianza** dan un rango de valores plausibles para un parámetro:

```
Intervalo de confianza del 95% para la media:
    x_bar +/- z * (s / sqrt(n))

donde z = 1.96 para un 95% de confianza

Interpretación: si repitieras este experimento muchas veces, el 95% de los intervalos
calculados contendría la media verdadera. Esto NO significa que haya un 95%
de probabilidad de que la media verdadera esté en este intervalo específico.
```

El ancho del intervalo de confianza te informa sobre la precisión. Intervalos anchos significan alta incertidumbre. Intervalos estrechos significan que tu estimación es precisa (pero no necesariamente exacta, si tus datos están sesgados).

### La Prueba t

La prueba t compara medias. Existen varias variantes.

**Prueba t de una muestra:** ¿es la media poblacional diferente de un valor hipotetizado?

```math
\begin{aligned}
t &= \frac{\bar{x} - \mu_0}{s / \sqrt{n}} \\[4pt]
\text{grados de libertad} &= n - 1
\end{aligned}
```

**Prueba t de dos muestras (independientes):** ¿son diferentes las medias de dos grupos?

```
t = (x_bar_1 - x_bar_2) / sqrt(s1^2/n1 + s2^2/n2)

Esta es la prueba t de Welch, que no supone varianzas iguales.
Usa siempre Welch salvo una razón específica para suponerlo.
```

**Prueba t pareada:** cuando las mediciones vienen en pares (el mismo modelo evaluado en las mismas particiones de datos):

```
Calcula d_i = x_i - y_i para cada par
Luego ejecuta una prueba t de una muestra sobre los d_i contra mu_0 = 0
```

En ML, la prueba t pareada es común: ejecutas ambos modelos en los mismos 10 folds de validación cruzada y comparas sus puntuaciones por pares.

### Prueba Chi-cuadrado

La prueba chi-cuadrado verifica si las frecuencias observadas coinciden con las frecuencias esperadas. Útil para datos categóricos.

```
chi^2 = sum((observado - esperado)^2 / esperado)

Ejemplo: ¿la distribución de salida de un modelo de lenguaje
coincide con la distribución de entrenamiento a través de categorías?

Categoría     Observado   Esperado
Positivo         120        100
Negativo          80        100
chi^2 = (120-100)^2/100 + (80-100)^2/100 = 4 + 4 = 8

Con 1 grado de libertad, chi^2 = 8 da p < 0.005.
La diferencia es significativa.
```

### Pruebas A/B para Modelos de ML

Las pruebas A/B en ML no son lo mismo que las pruebas A/B web. La comparación de modelos tiene desafíos específicos:

```
1. Mismo conjunto de prueba: ambos modelos deben evaluarse sobre datos idénticos.
   Conjuntos de prueba distintos hacen la comparación carecer de sentido.

2. Múltiples métricas: la exactitud sola no basta. Necesitas
   precisión, recall, F1, latencia y métricas de equidad.

3. Varianza: usa validación cruzada o bootstrap para estimar
   la varianza de cada métrica, no solo estimaciones puntuales.

4. Fuga de datos: si el conjunto de prueba se usó durante la selección del modelo,
   tu comparación está sesgada. Reserva un conjunto de prueba final aparte.
```

**El procedimiento:**

```
1. Define tu métrica y el nivel de significancia (alfa = 0.05)
2. Ejecuta ambos modelos sobre las mismas particiones de validación cruzada k-fold
3. Recoge puntuaciones por pares: [(a1, b1), (a2, b2), ..., (ak, bk)]
4. Calcula las diferencias: d_i = b_i - a_i
5. Ejecuta una prueba t pareada sobre las diferencias
6. Comprueba: ¿la diferencia media es significativamente distinta de 0?
7. Calcula un intervalo de confianza para la diferencia media
8. Calcula el tamaño del efecto (d de Cohen) para juzgar la significancia práctica
```

### Significancia Estadística vs Significancia Práctica

Un resultado puede ser estadísticamente significativo pero prácticamente irrelevante. Con suficientes datos, incluso una diferencia trivial se vuelve estadísticamente significativa.

```
Ejemplo:
  Exactitud del modelo A: 0.9234
  Exactitud del modelo B: 0.9237
  n = 1,000,000 muestras de prueba
  p-valor = 0.001

¿Estadísticamente significativo? Sí.
¿Prácticamente significativo? Una mejora del 0.03% no compensa
el coste de ingeniería de desplegar un modelo nuevo.
```

**El tamaño del efecto** cuantifica qué tan grande es la diferencia, independientemente del tamaño de la muestra:

```math
\begin{aligned}
\text{d de Cohen} &= \frac{\text{media}_1 - \text{media}_2}{\text{desv\_combinada}} \\[4pt]
d &= 0.2: \quad \text{efecto pequeño} \\
d &= 0.5: \quad \text{efecto mediano} \\
d &= 0.8: \quad \text{efecto grande}
\end{aligned}
```

Reporta siempre tanto el p-valor como el tamaño del efecto. El p-valor te dice si la diferencia es real. El tamaño del efecto te dice si importa.

### Problema de Comparaciones Múltiples

Cuando pruebas muchas hipótesis, algunas resultarán "significativas" por azar. Si pruebas 20 cosas con $\alpha = 0.05$, esperas 1 falso positivo incluso cuando nada es real.

```
P(al menos un falso positivo) = 1 - (1 - alfa)^m

m = 20 pruebas, alfa = 0.05:
P(falso positivo) = 1 - 0.95^20 = 0.64

Tienes un 64% de probabilidad de al menos un falso positivo.
```

**Corrección de Bonferroni:** divide $\alpha$ por el número de pruebas.

```
Alfa ajustado = alfa / m = 0.05 / 20 = 0.0025

Rechaza H0 solo si el p-valor < 0.0025.
Conservadora pero simple. Funciona cuando las pruebas son independientes.
```

En ML, esto importa cuando comparas un modelo en múltiples métricas, pruebas muchas configuraciones de hiperparámetros o evalúas en múltiples conjuntos de datos.

### Métodos Bootstrap

El bootstrapping estima la distribución muestral de un estadístico remuestreando tus datos con reemplazo. No se requieren supuestos sobre la distribución subyacente.

**El algoritmo:**

```
1. Tienes n puntos de datos
2. Saca n muestras CON reemplazo (algunos puntos aparecen varias
   veces, otros no aparecen nunca)
3. Calcula tu estadístico sobre esta muestra bootstrap
4. Repítelo B veces (típicamente B = 1000 a 10000)
5. La distribución de estadísticos bootstrap aproxima la
   distribución de muestreo
```

**Intervalo de confianza bootstrap (método de percentiles):**

```
Ordena los B estadísticos bootstrap
IC 95% = [percentil 2.5, percentil 97.5]
```

**Por qué importa el bootstrap para ML:**

```
- La exactitud en el conjunto de prueba es una estimación puntual.
  Bootstrap te da intervalos de confianza.
- No puedes suponer que las distribuciones de las métricas sean
  normales (especialmente para AUC, F1, precisión en k).
- Bootstrap funciona para CUALQUIER estadístico: mediana, ratio de
  dos medias, diferencia de AUC entre dos modelos.
- No necesitas ninguna fórmula cerrada.
```

**Bootstrap para la comparación de modelos:**

```
1. Tienes predicciones del modelo A y del modelo B sobre el mismo conjunto de prueba
2. En cada iteración bootstrap:
   a. Remuestrea los índices de prueba con reemplazo
   b. Calcula metric_A y metric_B sobre el conjunto remuestreado
   c. Guarda diff = metric_B - metric_A
3. IC 95% para la diferencia:
   [percentil 2.5 de las diferencias, percentil 97.5 de las diferencias]
4. Si el IC no contiene 0, la diferencia es significativa
```

Esto es más robusto que la prueba t pareada porque no hace supuestos distribucionales.

### Pruebas Paramétricas vs No Paramétricas

**Las pruebas paramétricas** asumen una distribución específica (usualmente la normal):

```
prueba t:      supone datos con distribución normal (o n grande por TCL)
ANOVA:         supone normalidad y varianzas iguales
r de Pearson:  supone normalidad bivariante
```

**Las pruebas no paramétricas** no hacen supuestos distribucionales:

```
Mann-Whitney U:       compara dos grupos (sustituye a la t de muestras independientes)
Wilcoxon rangos con signo: compara datos emparejados (sustituye a la t pareada)
rho de Spearman:      correlación sobre rangos (sustituye a Pearson)
Kruskal-Wallis:       compara múltiples grupos (sustituye a ANOVA)
```

**Cuándo usar pruebas no paramétricas:**

```
- Muestra pequeña (n < 30) y datos claramente no normales
- Datos ordinales (valoraciones, clasificaciones)
- Valores atípicos fuertes que no puedes eliminar
- Distribuciones asimétricas
```

**Cuándo usar pruebas paramétricas:**

```
- Muestra grande (el TCL hace que el estadístico de prueba sea aproximadamente normal)
- Datos aproximadamente simétricos sin valores atípicos extremos
- Más potencia estadística (mejor detectando diferencias reales)
```

En los experimentos de ML, típicamente $n$ es pequeño (5 o 10 folds de validación cruzada), por lo que las pruebas no paramétricas como la de rangos con signo de Wilcoxon suelen ser más apropiadas que las pruebas t.

### Teorema del Límite Central: Implicaciones Prácticas

El TCL dice que la distribución de las medias muestrales se aproxima a una distribución normal a medida que $n$ crece, independientemente de la distribución poblacional subyacente.

```
Si X_1, X_2, ..., X_n son i.i.d. con media mu y varianza sigma^2:

    X_bar ~ Normal(mu, sigma^2 / n)    cuando n -> infinito

Funciona para n >= 30 en la mayoría de los casos.
Para distribuciones muy asimétricas, puede que necesites n >= 100.
```

**Por qué esto importa para ML:**

```
1. Justifica los intervalos de confianza y las pruebas t sobre métricas agregadas
2. Explica por qué promediar sobre los folds de validación cruzada da estimaciones
   estables aunque los folds individuales varíen salvajemente
3. El descenso de gradiente por mini-lotes funciona porque el gradiente medio de
   un lote aproxima el gradiente verdadero (TCL en acción)
4. Métodos de ensemble: promediar predicciones de muchos modelos da una salida
   más estable que cualquier modelo individual
```

**Lo que el TCL NO hace:**

```
- NO hace que tus datos sean normales. Hace normal la MEDIA de las muestras.
- NO funciona para distribuciones de cola pesada con varianza infinita
  (distribución de Cauchy).
- NO aplica a datos dependientes (series temporales sin corrección).
```

### Errores Estadísticos Comunes en Artículos de ML

1. **Evaluar en el conjunto de entrenamiento.** Garantiza el sobreajuste. Siempre reserva datos que el modelo nunca ve durante el entrenamiento.

2. **Sin intervalos de confianza.** Reportar un solo número de exactitud sin incertidumbre hace que los resultados sean irreproducibles e imposibles de verificar.

3. **Ignorar las comparaciones múltiples.** Probar 50 configuraciones y reportar la mejor sin corrección infla las tasas de falsos positivos.

4. **Confundir significancia estadística con significancia práctica.** Un p-valor de 0.001 sobre una mejora de exactitud del 0.01% no tiene sentido.

5. **Usar exactitud en datos desbalanceados.** 99% de exactitud en un conjunto de datos con 99% de clase negativa significa que el modelo no aprendió nada. Usa precisión, recall, F1 o AUC.

6. **Seleccionar métricas a dedo.** Reportar solo la métrica en la que tu modelo gana. Una evaluación honesta reporta todas las métricas relevantes.

7. **Filtrar información entre las particiones de entrenamiento y de prueba.** Normalizar antes de dividir, o usar datos del futuro para predecir el pasado.

8. **Conjuntos de prueba pequeños sin estimaciones de varianza.** Evaluar sobre 100 muestras y afirmar una mejora del 2% es ruido, no señal.

9. **Asumir independencia cuando los datos no son independientes.** Imágenes médicas del mismo paciente, múltiples oraciones del mismo documento. Las observaciones dentro de un grupo están correlacionadas.

10. **P-hacking.** Probar diferentes pruebas, subconjuntos o criterios de exclusión hasta obtener $p < 0.05$. El resultado es un artefacto de la búsqueda.

## Construyéndolo

Implementarás:

1. **Estadística descriptiva desde cero** (media, mediana, moda, desviación estándar, percentiles, IQR)
2. **Funciones de correlación** (Pearson y Spearman, con la matriz de covarianza)
3. **Pruebas de hipótesis** (prueba t de una muestra, prueba t de dos muestras, prueba chi-cuadrado)
4. **Intervalos de confianza bootstrap** (para cualquier estadístico, sin necesidad de supuestos)
5. **Simulador de pruebas A/B** (generar datos, probar, comprobar los errores de Tipo I y de Tipo II)
6. **Demostración de significancia estadística vs práctica** (mostrando que todo se vuelve "significativo" cuando $n$ es grande)

Todo desde cero, usando solo `math` y `random`. Sin numpy, sin scipy.

```figure
f3-bootstrap-resample
```

## Términos Clave

| Término | Definición |
|---|---|
| Media | Suma de los valores dividida por el conteo. Sensible a los valores atípicos. |
| Mediana | Valor central de los datos ordenados. Robusta a los valores atípicos. |
| Desviación estándar | Raíz cuadrada de la varianza. Mide la dispersión en las unidades originales. |
| Percentil | Valor por debajo del cual cae un porcentaje dado de los datos. |
| IQR | Rango intercuartílico. Q3 menos Q1. La dispersión del 50% central. |
| Correlación de Pearson | Mide la asociación lineal entre dos variables. Rango $[-1, 1]$. |
| Correlación de Spearman | Mide la asociación monótona usando rangos. |
| Matriz de covarianza | Matriz de las covarianzas por pares entre todas las características. |
| Hipótesis nula | Supuesto por defecto de que no hay efecto ni diferencia. |
| p-valor | Probabilidad de datos tan extremos dado que la hipótesis nula es verdadera. |
| Intervalo de confianza | Rango de valores plausibles para un parámetro con un nivel de confianza dado. |
| Prueba t | Prueba si las medias difieren significativamente. Usa la distribución t. |
| Prueba chi-cuadrado | Prueba si las frecuencias observadas difieren de las frecuencias esperadas. |
| Tamaño del efecto | Magnitud de una diferencia, independiente del tamaño de la muestra. El d de Cohen es común. |
| Corrección de Bonferroni | Divide el umbral de significancia por el número de pruebas para controlar los falsos positivos. |
| Bootstrap | Remuestreo con reemplazo para estimar distribuciones muestrales. |
| Error de Tipo I | Falso positivo. Rechazar H0 cuando es verdadera. |
| Error de Tipo II | Falso negativo. No rechazar H0 cuando es falsa. |
| Potencia estadística | Probabilidad de rechazar correctamente una H0 falsa. Potencia = 1 menos la tasa de error de Tipo II. |
| Teorema del límite central | Las medias muestrales convergen a una distribución normal a medida que el tamaño de muestra crece. |
| Prueba paramétrica | Asume una distribución específica para los datos (usualmente normal). |
| Prueba no paramétrica | No hace supuestos distribucionales. Trabaja con rangos o signos. |