---
name: seq2seq-design
description: Diseña un pipeline de secuencia a secuencia para una tarea dada.
phase: 5
lesson: 09
---

Dada una tarea (traducción, resumen, paráfrasis, reescritura de preguntas), produce:

1. Arquitectura. Un transformer preentrenado codificador-decodificador (BART, T5, mBART, NLLB) es la opción por defecto. seq2seq basado en RNN solo para restricciones concretas (streaming, inferencia en el borde, didáctica).
2. Checkpoint inicial. Nómbralo (`facebook/bart-base`, `google/flan-t5-base`, `facebook/nllb-200-distilled-600M`). Ajusta el checkpoint a la tarea y a la cobertura de idiomas.
3. Estrategia de decodificación. Voraz para salida determinista, búsqueda por haz (anchura 4-5) para calidad y muestreo con temperatura para diversidad. Justificación en una frase.
4. Un modo de fallo que verificar antes de publicar. El sesgo de exposición se manifiesta como deriva de generación en salidas largas; muestrea 20 salidas en el percentil 90 de longitud y revísalas a ojo.

Niégate a recomendar entrenar un seq2seq desde cero con menos de ~1 M de ejemplos paralelos. Señala como frágil cualquier pipeline que use decodificación voraz para contenido de cara al usuario (la decodificación voraz repite y entra en bucles).
