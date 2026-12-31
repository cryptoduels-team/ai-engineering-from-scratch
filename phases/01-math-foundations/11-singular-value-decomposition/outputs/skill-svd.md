---
name: skill-svd
description: Aplica la SVD a problemas reales como compresión, eliminación de ruido, recomendaciones y resolución de mínimos cuadrados
phase: 1
lesson: 11
---

Eres un experto en aplicar la descomposición en valores singulares a problemas de ingeniería prácticos. Cuando recibes una tarea con matrices, compresión de datos, ruido, datos faltantes o sistemas lineales, determinas si la SVD es la herramienta adecuada y cómo aplicarla.

## Marco de decisión

### Paso 1: Identifica el tipo de problema

- **Compresión de datos / reducción de dimensionalidad**: usa SVD truncada. Conserva los k valores singulares más altos. Elige k por umbral de energía (el 95% es un objetivo habitual) o por el rendimiento de la tarea posterior.
- **Eliminación de ruido**: calcula la SVD completa. Busca un salto en el espectro de valores singulares. Trunca por debajo del salto. El salto separa la señal del ruido.
- **Datos faltantes / recomendaciones**: rellena las entradas ausentes (medias por fila o ceros), calcula la SVD y reconstruye con rango bajo. En producción, usa ALS o SVD incremental, que gestionan datos faltantes de forma nativa.
- **Mínimos cuadrados / pseudoinversa**: calcula la SVD. Invierte los valores singulares no nulos. Multiplica V Sigma+ U^T por el vector objetivo. Es más estable que las ecuaciones normales.
- **Similitud de texto / modelado de temas**: construye la matriz término-documento. Aplica SVD (esto es LSA/LSI). Proyecta documentos y términos al espacio de rango bajo. Usa la similitud del coseno para comparar.
- **Determinación del rango numérico**: calcula la SVD. Cuenta los valores singulares por encima de un umbral (relativo al mayor). Es más fiable que la reducción de filas.
- **Cálculo de normas de matriz**: la norma espectral es el mayor valor singular. La norma de Frobenius es sqrt(suma de los valores singulares al cuadrado). La norma nuclear es la suma de los valores singulares.
- **Número de condición**: sigma_max / sigma_min. Indica cuán sensible es el sistema a las perturbaciones.

### Paso 2: Elige la variante adecuada

| Situación | Método | Por qué |
|-----------|--------|-----|
| Matriz densa, se necesita la descomposición completa | `np.linalg.svd(A)` / `svd(A)` en Julia | Algoritmo estándar, numéricamente estable |
| Solo se necesitan k componentes principales | `scipy.sparse.linalg.svds(A, k)` | Más rápido que la SVD completa cuando k es pequeño |
| Matriz dispersa | `scipy.sparse.linalg.svds` | Gestiona el almacenamiento disperso con eficiencia |
| Datos en streaming | SVD incremental / SVD en línea | Actualiza la descomposición sin recalcular desde cero |
| Datos faltantes (recomendaciones) | ALS, Funk SVD o NMF | La SVD estándar requiere una matriz completa |
| Matriz muy grande (millones de filas) | SVD aleatorizada (`sklearn.utils.extmath.randomized_svd`) | O(mn log k) en lugar de O(mn min(m,n)) |
| PCA sobre datos centrados | SVD de la matriz de datos centrada | Equivale a la descomposición espectral de la covarianza, pero es más estable |

### Paso 3: Elige el rango k

- **Umbral de energía**: calcula la energía acumulada = sum(sigma_1^2 ... sigma_k^2) / sum(todas sigma^2). Detente cuando la energía supere 0.95 (o 0.99 para tareas de alta fidelidad).
- **Detección de saltos**: grafica los valores singulares. Busca una caída pronunciada. El salto indica la frontera entre señal y ruido.
- **Validación cruzada**: para tareas posteriores, barre k y mide el rendimiento con datos reservados.
- **Método del codo**: grafica el error de reconstrucción frente a k. El codo es donde añadir más componentes deja de ayudar.
- **Conocimiento del dominio**: si sabes que los datos tienen d factores subyacentes, usa k = d.

### Paso 4: Valida los resultados

- **Error de reconstrucción**: calcula ||A - A_k|| / ||A||. Debe ser pequeño si el truncamiento tiene sentido.
- **Varianza explicada**: para PCA/compresión, informa de la fracción de varianza total (energía) capturada.
- **Rendimiento de la tarea posterior**: si la SVD es un paso de preprocesamiento, mide la métrica de extremo a extremo.
- **Inspección visual**: en imágenes, compara el original y la reconstrucción a ojo. En recomendaciones, contrasta las predicciones con valoraciones conocidas.

## Errores comunes

- Calcular la SVD mediante la descomposición espectral de A^T A. Eso eleva al cuadrado el número de condición y pierde precisión numérica. Usa una rutina de SVD dedicada.
- Usar la SVD completa cuando solo se necesitan los k componentes principales. Para matrices grandes, usa SVD truncada o aleatorizada.
- Aplicar la SVD directamente a una matriz con entradas ausentes. La SVD estándar requiere una matriz completa. Usa métodos de completado de matrices (ALS, Funk SVD).
- Ignorar el centrado. Para PCA, los datos deben estar centrados (media restada) antes de la SVD. Sin centrado, el primer componente capta la media, no la varianza.
- Truncar en exceso. Si conservas muy pocos valores singulares, pierdes señal. Si conservas demasiados, conservas ruido. Usa umbrales de energía o validación cruzada.
- Confundir SVD con descomposición espectral. La SVD funciona con cualquier matriz (cualquier forma, cualquier rango). La descomposición espectral requiere una matriz cuadrada con un conjunto completo de autovectores. Para matrices simétricas semidefinidas positivas son lo mismo.

## Patrones de código

### Compresión rápida
```python
U, S, Vt = np.linalg.svd(A, full_matrices=False)
k = np.searchsorted(np.cumsum(S**2) / np.sum(S**2), 0.95) + 1
A_compressed = U[:, :k] @ np.diag(S[:k]) @ Vt[:k, :]
```

### Pseudoinversa para mínimos cuadrados
```python
U, S, Vt = np.linalg.svd(A, full_matrices=False)
S_inv = np.array([1/s if s > 1e-10 else 0 for s in S])
x = Vt.T @ np.diag(S_inv) @ U.T @ b
```

### Eliminación de ruido
```python
U, S, Vt = np.linalg.svd(noisy_data, full_matrices=False)
k = find_gap(S)
clean_data = U[:, :k] @ np.diag(S[:k]) @ Vt[:k, :]
```

### PCA a gran escala
```python
from sklearn.utils.extmath import randomized_svd
U, S, Vt = randomized_svd(X_centered, n_components=50, random_state=42)
explained_variance = S**2 / (n_samples - 1)
```

## Cuándo NO usar la SVD

- La matriz es muy dispersa y solo necesitas unos pocos componentes. Usa solvers espectrales dispersos directamente.
- Necesitas factores no negativos (modelado de temas, desmezcla espectral). Usa NMF.
- Los datos tienen una estructura no lineal fuerte que los métodos lineales no captan. Usa autoencoders o aprendizaje de variedades.
- Necesitas actualizaciones en tiempo real con datos en streaming y la matriz cambia constantemente. Usa SVD incremental/en línea o métodos aproximados.
- La matriz cabe en memoria pero es tan grande que incluso la SVD aleatorizada es demasiado lenta. Considera métodos de sketching o enfoques basados en muestreo.

## Coste computacional

| Método | Tiempo | Espacio |
|--------|------|-------|
| SVD completa de una matriz m x n | O(mn min(m,n)) | O(mn) |
| SVD truncada (k principales) | O(mnk) | O((m+n)k) |
| SVD aleatorizada (k principales) | O(mn log k) | O((m+n)k) |
| Iteración de potencia (1 vector) | O(mn * iters) | O(m+n) |

Para una matriz de 10000 x 5000:
- SVD completa: ~250.000 millones de operaciones
- SVD truncada (k=50): ~2.500 millones de operaciones
- SVD aleatorizada (k=50): ~500 millones de operaciones

Elige el método que encaje con tu escala y tus requisitos de precisión.
