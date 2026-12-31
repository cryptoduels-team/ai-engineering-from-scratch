---
name: skill-ml-design-review
description: Revisa un documento de diseño de sistema de ML antes de entrenar, primero los huecos bloqueantes
version: 1.0.0
phase: 2
lesson: 19
tags: [ml-system-design, design-review, baselines, serving, rollout]
---

# Revisión de diseño de ML

Usa esta skill cuando alguien comparta un documento de diseño, una propuesta o un plan de un modelo que tomará decisiones reales. Revisa el documento en el orden de abajo. Informa primero de los huecos bloqueantes, después del resto de huecos y después de las preguntas.

## Paso 1: Revisa los seis puntos bloqueantes

Detén la revisión y pide un arreglo cuando falte cualquiera de estos puntos:

1. **Decisión.** El documento nombra la acción que usa cada predicción y quién o qué la toma.
2. **Métrica de negocio.** El documento nombra el resultado de la empresa que la decisión debe cambiar y cómo lo mide un experimento.
3. **Línea base sólida.** El documento compara el modelo con una regla heurística o con el sistema actual. Una línea base de clase mayoritaria no basta.
4. **Sin fuga.** El documento confirma que cada característica existe en el momento de la predicción.
5. **Despliegue y reversión.** El plan tiene una etapa en sombra o canario y una reversión que tarda minutos.
6. **Valores por defecto ante fallos.** Cada modo de fallo tiene una acción por defecto, como la regla heurística o la última puntuación válida.

## Paso 2: Revisa el planteamiento del problema

- La predicción nombra una entidad, un objetivo y un horizonte, como «el usuario cancela en los próximos 30 días».
- El documento explica por qué no basta una regla o una tabla de búsqueda.
- El tipo de tarea de ML encaja con la decisión: clasificación, regresión, ordenación, pronóstico o detección de anomalías.

## Paso 3: Revisa las métricas

| Capa | Pregunta |
|---|---|
| Fuera de línea | ¿La métrica coincide con el umbral de decisión? Usa precisión en el 5% superior si el trabajo actúa sobre el 5% superior. |
| En línea | ¿Qué señales en vivo muestran que el modelo funciona: tasa de aceptación, proporción de peticiones puntuadas, distribución de puntuaciones? |
| Negocio | ¿Qué experimento mide el resultado y cuánto tarda en llegar? |
| Salvaguardas | ¿Qué métricas no deben empeorar: coste, latencia, quejas, bajas? |

## Paso 4: Revisa los datos y las etiquetas

- De dónde vienen las etiquetas y quién es dueño de esa tabla
- El retraso de las etiquetas en días y qué monitoriza el equipo hasta que lleguen
- El número de ejemplos positivos
- Un conjunto de reserva basado en el tiempo, con el periodo más reciente apartado

## Paso 5: Revisa la elección de servicio con aritmética

Pide cinco números: entidades, peticiones por día, QPS pico, antigüedad máxima en horas y presupuesto de latencia p99. Después calcula el precio de ambos modos:

```text
batch runs per day   = 24 / (max_staleness_hours - batch_job_hours)
batch cost per day   = entities * runs per day * price per prediction + lookups * price per lookup
online replicas      = max(2, ceil(peak_qps / qps per replica))
online cost per day  = replicas * price per replica hour * 24
```

- El lote no puede funcionar cuando el límite de antigüedad es menor que un trabajo por lotes.
- En línea no puede funcionar cuando la latencia del modelo supera el presupuesto p99.
- Cuando ambos funcionan, prefiere el más barato y comprueba cuántas puntuaciones por lotes nadie lee.
- Las entidades nuevas sin historial necesitan una vía en línea o una regla.

## Paso 6: Revisa los bucles de retroalimentación

Pregunta cómo las decisiones del modelo cambian sus futuros datos de entrenamiento:

- ¿Una intervención, como una oferta o un bloqueo, oculta el resultado verdadero?
- ¿Solo los elementos que el modelo muestra recogen retroalimentación?
- ¿Hay un grupo de reserva aleatorio o una cuota de exploración que mantenga datos limpios?
- ¿El sistema registra la puntuación y la decisión con cada ejemplo?

## Paso 7: Escribe la revisión

Usa este formato:

```text
Verdict: ready for review | revise
Blocking: <list, or "none">
Missing: <list of non-blocking gaps>
Serving check: <batch $/day, online $/day, chosen mode, pass or fail>
Questions: <at most five questions for the author>
```

Para puntuar una versión JSON del documento, ejecuta `python3 code/main.py path/to/design_doc.json` desde la carpeta de la lección.
