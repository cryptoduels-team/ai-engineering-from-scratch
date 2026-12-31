---
name: skill-segmentation-mask-inspector
description: Reporta la distribución de clases, estadísticas de máscaras predichas y las clases más propensas a subpredicción o bordes difuminados
version: 1.0.0
phase: 4
lesson: 7
tags: [computer-vision, segmentation, debugging, evaluation]
---

# Inspector de máscaras de segmentación

Un diagnóstico para la brecha entre «la pérdida bajó» y «las máscaras realmente se ven bien».

## Cuándo usarla

- Justo después de una ejecución de entrenamiento cuando mIoU parece correcto pero la inspección visual dice lo contrario.
- Antes del despliegue: comprobar el balance de clases de las predicciones frente a la verdad de referencia.
- Cuando el IoU por clase es alto para objetos grandes pero bajo para los pequeños.
- Al depurar artefactos de borde que no aparecen en IoU porque son pequeños en recuento de píxeles.

## Entradas

- `preds`: tensor (N, H, W) de IDs de clase predichos.
- `targets`: tensor (N, H, W) de IDs de clase de verdad de referencia.
- `num_classes`: entero.
- Opcional `class_names`: lista de C cadenas.

## Pasos

1. **Histogramas de píxeles por clase.** Calcula el porcentaje de píxeles por clase para `preds` y `targets`. Marca cualquier clase donde `|pred% - gt%| / max(gt%, 1e-6) > 0.30` (desviación relativa superior al 30%). Para las clases ausentes de la verdad de referencia (`gt% == 0`), marca directamente cualquier participación predicha superior a `0.3`.

2. **IoU por clase** y **F1 de borde por clase**. El F1 de borde se calcula dilatando cada máscara 3 píxeles, intersecando y puntuando. Las clases con IoU > 0.7 pero F1 de borde < 0.5 están difuminando bordes.

3. **Recall de objetos pequeños.** Separa cada componente conectado de la verdad de referencia en contenedores de tamaño (diminuto < 100 px, pequeño < 1000 px, mediano < 10000 px, grande >= 10000 px). Reporta el recall por contenedor y por clase. Un recall de objetos pequeños por debajo de 0.3 mientras el de objetos grandes supera 0.9 indica un problema de resolución / campo receptivo.

4. **Pares de confusión.** Para cada clase, encuentra la clase con la que más se confunde (la clase predicha errónea más común dentro de su máscara de verdad de referencia). Reporta los 3 pares principales.

5. **Comprobación de saturación (requiere `probs` o `logits`, no solo `preds`).** Si quien llama pasa la distribución de probabilidad cruda por píxel `probs: (N, C, H, W)`, calcula la fracción de píxeles donde `probs.max(dim=1) > 0.99` por clase. Una saturación alta (>0.9 de los píxeles de una clase) sugiere exceso de confianza: candidata a suavizado de etiquetas o calibración. Cuando solo están disponibles los `preds` tras argmax, omite este paso y anótalo en el informe.

## Formato del informe

```
[mask-inspector]
  classes: C

[class distribution]
  name       gt %    pred %   delta
  ...

[metrics]
  class       IoU     bF1    recall_tiny  recall_small  recall_medium  recall_large
  ...

[confusion pairs]
  class A confused with class B: <N> pixels (most common)
  class B confused with class A: <N> pixels
  ...

[verdict]
  most impactful issue: <one sentence>
```

## Reglas

- Ordena las filas de clases por participación descendente de píxeles de verdad de referencia para que las clases más frecuentes vayan primero.
- Marca las clases con IoU < 0.4 o F1 de borde < 0.3 como `critical`.
- Cuando el recall de objetos pequeños sea el fallo dominante, recomienda: entrenamiento de mayor resolución, stride más pequeño en la última etapa del codificador o un decoder con pirámide de características.
- Cuando el F1 de borde sea el fallo dominante, recomienda: pérdida consciente del borde (Lovasz o BoundaryLoss), TTA con volteo horizontal y un decoder sin stride.
- Nunca emitas índices de clase como único identificador; si se proporciona `class_names`, úsalo en cada fila.
