---
name: skill-classification-diagnostics
description: Dada una matriz de confusión y nombres de clases, muestra fallos por clase y propone la corrección de mayor impacto
version: 1.0.0
phase: 4
lesson: 4
tags: [computer-vision, classification, evaluation, debugging]
---

# Diagnóstico de clasificación

Una lente de lectura para matrices de confusión. La exactitud agregada te dice que un clasificador funciona. La matriz de confusión te dice *qué es lo que aún no sabe*.

## Cuándo usarla

- En la primera mirada al rendimiento de validación de un clasificador entrenado.
- Entre ejecuciones de entrenamiento para decidir qué cambiar después.
- Antes de desplegar un modelo: verificar que ninguna clase crítica esté fallando en silencio.
- Al depurar una regresión en producción donde la exactitud general bajó un punto y necesitas saber por qué.

## Entradas

- `cm`: matriz de confusión CxC (filas = verdaderas, columnas = predichas).
- `labels`: lista de C nombres de clases, en el mismo orden.
- Opcional `class_priors`: frecuencia de entrenamiento por clase (por defecto, las sumas de fila de `cm`).

## Pasos

1. **Calcula métricas por clase.** Trata cualquier división por cero como la métrica indefinida para esa clase, y repórtala como `n/a`; nunca la sustituyas en silencio por 0.
   - precision_i = cm[i,i] / sum(cm[:, i])   (indefinida cuando la clase nunca se predijo)
   - recall_i    = cm[i,i] / sum(cm[i, :])   (indefinida cuando la clase no tiene muestras de verdad de referencia)
   - f1_i        = 2 * p * r / (p + r)        (indefinida cuando cualquiera de sus componentes es indefinida)

2. **Ordena hasta tres clases peores** por F1. Si la matriz de confusión tiene menos de tres clases, ordena todas las que existan. Excluye las clases con todas las métricas indefinidas.

3. **Encuentra la celda fuera de diagonal más alta por fila**: la clase que con mayor frecuencia le roba a esta clase. Repórtala como `true -> predicted`.

4. **Clasifica el modo de fallo** de cada clase peor. Usa estos umbrales cuantitativos para que la etiqueta sea reproducible:
   - `ambiguity`: confusión bidireccional con otra clase: tanto `cm[i,j] / sum(cm[i, :]) >= 0.15` como `cm[j,i] / sum(cm[j, :]) >= 0.15`.
   - `imbalance`: la clase tiene `< 0.5x` el recuento de entrenamiento de su principal confusor.
   - `label_noise`: `|precision_i - recall_i| >= 0.2` y la clase no está en las rutas de imbalance ni ambiguity.
   - `systematic`: ningún confusor individual supera 0.2 de participación en los errores de esta clase; los errores se reparten entre tres o más clases.

5. **Recomienda la única acción siguiente de mayor impacto**:
   - `ambiguity` -> recolecta o sintetiza ejemplos discriminativos, añade aumento dirigido que preserve la característica distintiva.
   - `imbalance` -> sobremuestrea la clase minoritaria o aplica una pérdida ponderada por clase.
   - `label_noise` -> audita una muestra estratificada de la clase; corrige las etiquetas erróneas antes de cualquier otro cambio.
   - `systematic` -> aumenta los datos de la clase o haz ajuste fino con un peso mayor en la pérdida de esta clase.

## Informe

```
[diagnostics]
  aggregate accuracy: X.XX
  macro F1:           X.XX

[top-3 worst classes]
  1. class <name>  F1 = X.XX  prec = X.XX  rec = X.XX
     top confusion: <name> -> <other>  (N cases)
     failure mode:  ambiguity | imbalance | label_noise | systematic
     action:        <one sentence>

  2. ...
  3. ...

[recommendation]
  single biggest lever: <one sentence naming the class and the fix>
```

## Reglas

- Devuelve como máximo tres clases. Más oculta la señal.
- Nombra al confusor dominante de cada clase peor; nunca resumas como "se confunde con muchas".
- Basa cada recomendación en la evidencia de la matriz de confusión. Nada de "añade más datos" genérico sin especificar qué clase.
- Cuando precisión y recall difieran en más de 0.2, señala siempre el ruido de etiquetas como candidato: las clases reales suelen tener P y R alineados tras el entrenamiento.
