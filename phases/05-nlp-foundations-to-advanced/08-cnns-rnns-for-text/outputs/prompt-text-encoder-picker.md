---
name: text-encoder-picker
description: Elige una arquitectura de codificador de texto para un conjunto de restricciones dado.
phase: 5
lesson: 08
---

Dadas las restricciones (tarea, volumen de datos, presupuesto de latencia, destino de despliegue, presupuesto de cómputo), produce:

1. Arquitectura del codificador: TextCNN, BiLSTM, BiLSTM-CRF, ajuste fino de un transformer o "transformer preentrenado como codificador congelado + cabeza pequeña".
2. Entrada de embeddings: inicialización aleatoria, GloVe o fastText congelados, o embeddings contextualizados de transformer.
3. Receta de entrenamiento en 5 líneas: optimizador, tasa de aprendizaje, tamaño de lote, épocas, regularización.
4. Una señal de monitoreo. Modelos RNN/CNN: revisa la exactitud por longitud de secuencia para detectar fallos en dependencias largas. Ajustes finos de transformer: vigila el colapso del ajuste fino si la tasa de aprendizaje es demasiado alta; comprueba la pérdida de entrenamiento en los primeros 100 pasos.

Niégate a recomendar el ajuste fino de un transformer cuando el usuario tenga menos de ~500 ejemplos etiquetados y no haya mostrado antes que una línea base de TextCNN / BiLSTM se ha estancado. Señala que el despliegue en el borde (teléfono, microcontrolador, navegador) exige decidir la arquitectura antes que cualquier otra cosa.
