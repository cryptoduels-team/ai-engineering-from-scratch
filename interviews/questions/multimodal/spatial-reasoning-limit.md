---
id: spatial-reasoning-limit
title: A general VLM for which shelf the item is on
card: multimodal
kind: tradeoff
level: 2
roles: [forward-deployed-ai-engineer, applied-ai-engineer]
rounds: [customer, system-design]
tags: [spatial-reasoning, evaluation, vlm-limits, fine-tuning]
minutes: 10
lessons: [phases/04-computer-vision/25-vision-language-models]
manuals: []
practice: []
cheatsheet: [vlm-model-families]
related: [multimodal/vlm-three-parts]
updated: 2026-11-03
---

Un equipo de almacén quiere un modelo vision-language general para responder "¿en qué estante está el artículo?" y "¿la caja está encima o debajo del pallet" a partir de frames de cámara. Planean lanzar en cuanto una demo funcione en diez imágenes. ¿Qué les dices?

## Respuesta corta

Las relaciones espaciales son el punto débil de los modelos vision-language de propósito general de hoy: en benchmarks de arriba y abajo, izquierda y derecha, conteo y distancia sacan cerca de 50 a 60 por ciento, por debajo del nivel humano. Una demo en diez imágenes no prueba nada sobre esa distribución. Construye primero un eval etiquetado de unos cientos de frames con las preguntas exactas, mide el modelo, y compáralo con un modelo de detección o de profundidad especializado cuya geometría de cajas haces post-proceso; si el modelo general se queda, hazle fine-tuning en la tarea y mantén una ruta de revisión humana para respuestas de baja confianza.

## Respuesta completa

### Por qué al modelo general le cuesta

El modelo ve tokens de parche proyectados y razona en lenguaje. Aprendió qué hay en una imagen a partir de pares de captions que rara vez dicen dónde exactamente. La cifra de la lección para benchmarks de razonamiento espacial es de 50 a 60 por ciento, y sus alternativas recomendadas para tareas puramente espaciales son un estimador de keypoints o de pose, un modelo de profundidad, o un detector con la geometría de cajas post-procesada.

### Cómo se ve un eval real

- Unos cientos de frames de las cámaras del almacén, no fotos de stock, con los dos tipos de pregunta escritos como los hará los operadores.
- Etiquetas de dos personas, con la concordancia medida.
- Un split por iluminación y posición de cámara, porque las imágenes de la demo no las van a cubrir.
- Una matriz de confusión por tipo de pregunta, no un solo número de precisión.

### Las alternativas

| Enfoque | Fortaleza | Costo |
|---|---|---|
| Detector más geometría de cajas | arriba, debajo, izquierda y derecha exactas en el plano de imagen desde las coordenadas | etiquetas para las clases de objeto; sin interfaz de lenguaje |
| Modelo de profundidad más detector | distancia y apilamiento | calibración por cámara |
| VLM general, zero-shot | cualquier pregunta en lenguaje natural | débil en relaciones espaciales; riesgo de alucinación |
| VLM general, con fine-tuning | una interfaz en lenguaje natural con el dominio aprendido | de 5,000 a 50,000 ejemplos etiquetados y horas de GPU |

### Si el VLM se queda

Haz fine-tuning con adapters de bajo rango en las capas de atención y de projector, que la lección dimensiona en rank 16 a 64 sobre una GPU de datacenter en 2 a 10 horas. Luego monitorea la alucinación en producción: una tasa de error cross-modal marca respuestas donde la confianza del texto es alta pero la similitud imagen-texto es baja, y las enruta a revisión.

### Qué decirles

Lanza un sistema medido, no una demo. Diez imágenes es un smoke test. El eval decide entre la ruta del detector y el modelo con fine-tuning, y el monitor de alucinación se queda gane la ruta que gane.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué un modelo que hace buenos captions falla en qué objeto está encima? Esperado: los captions describen contenido, no geometría; los pares de entrenamiento rara vez contienen relaciones precisas, y la posición fina se desvanece a medida que el language model razona sobre tokens proyectados.
- **Nivel 2:** ¿Qué pierde la ruta del detector? Esperado: la interfaz en lenguaje natural y el vocabulario abierto; solo responde las relaciones que calculas de las cajas, para las clases que etiquetaste.
- **Nivel 3:** ¿Cuántos frames necesita el eval, y cómo lo decides? Esperado: suficientes para que cada tipo de pregunta y cada condición de cámara tengan decenas de ejemplos; unos cientos en total es el piso, y lo haces crecer donde la matriz de confusión es inestable.
- **Nivel 3:** ¿Cómo cambia el panorama un codificador más fuerte? Esperado: los encoders auto-supervisados llevan más features espaciales densas y lideran los benchmarks centrados en visión; cambiar el codificador y reentrenar el projector es el ejercicio difícil de la lección para estas tareas.

## Respuestas incorrectas

- "La demo funcionó en diez imágenes, así que funciona." Diez imágenes no pueden cubrir las cámaras, la iluminación ni los tipos de relación; la cifra de benchmark para este tipo de pregunta está cerca de una moneda al aire para algunas relaciones.
- "Un VLM más grande arreglará el razonamiento espacial." El tamaño eleva el razonamiento de lenguaje más que la geometría; el consejo de la lección para tareas puramente espaciales es un modelo especializado.
- "Haz fine-tuning con las imágenes de la demo." Decenas de ejemplos no enseñan nada y sobreajustan; la ruta de fine-tuning necesita miles de frames etiquetados y un eval separado de ellos.

## Enseñado en

La [lección de vision-language models](../../../phases/04-computer-vision/25-vision-language-models/) da la cifra de razonamiento espacial, el presupuesto de fine-tuning y la tasa de error cross-modal.