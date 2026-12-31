---
name: skill-drift-monitoring
description: Planifica monitores de deriva para un modelo desplegado y clasifica una alerta de deriva
version: 1.0.0
phase: 2
lesson: 20
tags: [monitoring, drift, psi, kolmogorov-smirnov, chi-square, alerting]
---

# Monitorización de deriva

Usa esta skill en dos situaciones. Usa la Parte A cuando un modelo esté a punto de lanzarse y necesite monitores. Usa la Parte B cuando salte una alerta de deriva.

## Parte A: Planifica los monitores

### Paso 1: Enumera las señales por capa

| Capa | Señales mínimas |
|---|---|
| Salud del sistema | Latencia p99, tasa de error, peticiones por minuto |
| Entradas | Una prueba de deriva por característica importante, tasa de valores faltantes, categorías nuevas |
| Predicciones | Distribución de puntuaciones (PSI sobre deciles de puntuación), tasa de predicciones positivas |
| Resultados | La métrica fuera de línea del diseño, calculada solo sobre eventos etiquetados |

### Paso 2: Elige la prueba para cada entrada

- Característica numérica: PSI sobre deciles de referencia, más el estadístico KS `D`
- Característica categórica: prueba de chi-cuadrado sobre una tabla de dos filas, más la V de Cramér
- Característica con cinco o menos valores distintos: trátala como categórica

### Paso 3: Fija las ventanas

- Referencia: los datos de entrenamiento, o un periodo de producción que alguien haya comprobado
- Actual: una ventana lo bastante grande para que las ventanas limpias queden por debajo del nivel de aviso. Ejecuta las pruebas sobre datos limpios antiguos para medirlo.
- Cubre un ciclo semanal completo en la referencia cuando el tráfico cambie según el día de la semana

### Paso 4: Fija la política de alertas

Anota estos números antes del lanzamiento:

```text
family alpha          = 0.01
per-test alpha        = family alpha / number of tests
PSI warn / drift      = 0.10 / 0.25
KS D for drift        = 0.10 together with p < per-test alpha
Cramér's V for drift  = 0.10 together with p < per-test alpha
persistence           = 2 consecutive drift windows before an alert
outcome alert         = metric below reference metric - tolerance, for 2 windows
```

Envía los avisos a un panel. Envía las alertas a una persona.

### Paso 5: Registra el retraso de las etiquetas

Indica cuánto tardan en llegar las etiquetas y qué vigila el equipo hasta entonces. Si el retraso es mayor que una semana, añade una estimación de rendimiento que use probabilidades calibradas. Esa estimación maneja la deriva de covariables pero no puede detectar la deriva de concepto.

## Parte B: Clasifica una alerta

### Paso 1: Descarta un defecto del pipeline

Revisa esto primero, porque se parece a la deriva:

- Un cambio de esquema, una columna renombrada o un cambio de unidades
- Un pico de valores faltantes o de un valor por defecto
- Una categoría nueva que viene de un cambio de código, no de los usuarios
- Un join roto que rellena las características con nulos

### Paso 2: Nombra el tipo de deriva

| Evidencia | Deriva probable | Acción |
|---|---|---|
| Las entradas se movieron, la métrica de resultado estable | Deriva de covariables | Sigue vigilando. Reentrena solo si el tráfico se movió a regiones con pocos datos. |
| La tasa de positivos se movió, las entradas por clase parecen iguales | Deriva de prior | Recalibra las puntuaciones o mueve el umbral de decisión |
| Entradas estables, la métrica de resultado cayó | Deriva de concepto | Recoge etiquetas nuevas y después reentrena con datos etiquetados recientes |
| Las entradas se movieron y la métrica de resultado cayó | Deriva de covariables con daño, o ambos tipos | Reentrena con datos etiquetados recientes y comprueba el nuevo modelo en el periodo más reciente |

### Paso 3: Comprueba el tamaño del efecto

Un p-valor pequeño con una ventana grande dice poco. Informa del PSI, de `D` o de la V de Cramér, y del cambio en la métrica de resultado. Ordena las características con deriva según su importancia para el modelo.

### Paso 4: Escribe la nota de clasificación

```text
Alert: <signal, window end, value, threshold>
Pipeline check: <defect found or none>
Drift kind: covariate | prior | concept | unclear
Impact: <outcome metric change, or "labels pending until <date>">
Action: wait | recalibrate | collect labels | retrain | roll back
Owner and review date: <name, date>
```

Tras cualquier reentrenamiento, restablece la ventana de referencia a los nuevos datos de entrenamiento.
