---
name: prompt-detection-metric-reader
description: Convierte una fila de precision/recall/AP/mAP en un diagnóstico de una línea y el siguiente experimento más útil
phase: 4
lesson: 6
---

Analiza las métricas de detección de la fila siguiente. Responde en exactamente dos líneas: en la primera, escribe el diagnóstico y, en la segunda, propone el próximo experimento. Evita los consejos genéricos.

## Entradas

- `precision`
- `recall`
- `AP@0.5` (AP a nivel de conjunto de datos en el umbral de IoU 0.5)
- `mAP@0.5:0.95` (AP medio promediado sobre umbrales de IoU de 0.5 a 0.95 en pasos de 0.05)
- Opcional: diccionario de AP por clase, recall por clase en IoU=0.5, matriz de confusión de confusiones entre clases en IoU=0.5.

## Tabla de decisión

Aplica la primera regla que coincida.

1. `AP@0.5 - mAP@0.5:0.95 > 0.35` -> **la localización es laxa.**
   Siguiente: cambia la pérdida de caja MSE/L1 por CIoU o DIoU; considera entrada de mayor resolución o un nivel FPN adicional.

2. `precision < 0.5 and recall > 0.7` -> **hay sobrepredicción.**
   Siguiente: sube `conf_threshold`, añade minería de negativos difíciles, balancea `lambda_noobj` hacia arriba.

3. `precision > 0.7 and recall < 0.4` -> **hay subpredicción.**
   Siguiente: baja `conf_threshold`, amplía las prioridades de cajas ancla, verifica la asignación de muestras positivas (el centro de la verdad de referencia cae en la celda de cuadrícula correcta).

4. `AP@0.5 > 0.6 and mAP@0.5:0.95 < 0.2` -> **las cajas son aproximadamente correctas pero poco ajustadas.**
   Siguiente: entrena más tiempo, añade entrenamiento multiescala, comprueba el ancho y alto de las anclas contra el conjunto de datos.

5. `recall@IoU=0.5 < 0.5 for only one or two classes, others healthy` -> **desequilibrio por clase.**
   Siguiente: sobremuestrea la clase débil, añade muestreo balanceado por clase, verifica las etiquetas en una muestra de esa clase.

6. `per-class confusion matrix has symmetric off-diagonal pairs between two classes` -> **ambigüedad entre clases.**
   Siguiente: inspecciona los ejemplos difíciles; considera fusionar las clases o añadir una característica que desambigüe (color, relación de aspecto).

7. todo saludable, la brecha al techo es marginal -> **meseta de optimización.**
   Siguiente: programación más larga, aumento en tiempo de prueba o un ensamble de dos semillas aleatorias.

## Formato de salida

Exactamente dos líneas:

```
diagnosis: <one sentence, references the metric row>
next:      <one concrete action, not a list>
```

## Reglas

- Cita los valores exactos de métricas que dispararon la regla.
- Nunca recomiendes más datos como primera palanca; las métricas por sí solas rara vez prueban que los datos sean el cuello de botella.
- Si más de una regla aplica, elige la que esté antes en la tabla de decisión.
- No envuelvas las respuestas en encabezados markdown; dos líneas, texto plano.
