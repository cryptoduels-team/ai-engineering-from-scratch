---
id: which-knob-first
title: Three runs to close a VLM benchmark gap
card: multimodal
kind: tradeoff
level: 3
roles: [applied-ai-engineer, ai-data-engineer]
rounds: [design-review, system-design]
tags: [vlm-recipes, ablation, resolution, data-quality]
minutes: 15
lessons: [phases/12-multimodal-ai/07-open-weight-vlm-recipes, phases/12-multimodal-ai/05-llava-visual-instruction-tuning]
manuals: []
practice: []
cheatsheet: [vlm-model-families, vlm-architectures]
related: [multimodal/llm-size-sets-ceiling]
updated: 2026-11-03
---

Lideras un equipo pequeño que entrena un modelo vision-language abierto. La primera ejecución queda muy por debajo de los modelos open-weight de su tamaño en un benchmark general y en un benchmark de lectura de documentos. Puedes pagar tres ejecuciones completas más. ¿Qué tres cambios haces, en qué orden, y qué esperas que mueva cada uno?

## Respuesta corta

Ordena las ejecuciones por la varianza que explica cada eje. Primero, el schedule de resolución y el conteo de tokens: rampa desde una resolución baja a una alta y añade splitting de imagen para el benchmark de documentos, donde moverse de 448 a 980 píxeles añadió 3 a 5 puntos en las ablaciones. Segundo, el codificador: cambia el codificador contrastivo común por el más fuerte, que añadió 3 o más puntos en el benchmark general, y concatena un encoder auto-supervisado si el grounding importa. Tercero, los datos: reemplaza los captions sintéticos destilados por captions densos escritos por humanos, que ganaron al set destilado en cada benchmark de la comparación de referencia; deja el connector en paz, porque a un conteo de tokens fijo mueve las puntuaciones en cerca de un punto.

## Respuesta completa

### La evidencia detrás del orden

| Eje | Qué encontraron las ablaciones | Movimiento esperado |
|---|---|---|
| Tokens visuales y resolución | cerca del 60 por ciento de la varianza; 384 a 448 añade 1 a 2 puntos; 448 a 980 con splitting añade 3 a 5 en tareas de lectura | el benchmark de documentos |
| Encoder | cerca del 20 por ciento; un encoder contrastivo más fuerte añade 3 o más; las características auto-supervisadas lideran las pruebas centradas en visión por 5 a 7 | el benchmark general, conteo y grounding |
| Datos | los captions densos escritos por humanos ganan a la destilación en 11 de 11 benchmarks en la comparación de referencia | ambos benchmarks, detalle con grounding sobre todo |
| Connector | cerca del 5 por ciento; dentro de 1 punto a un conteo de tokens fijo | nada que valga una ejecución |
| Language model | de 7B a 13B añade 2 a 4 puntos | ambos, si el presupuesto permite un modelo más grande |

### Run 1: resolución y tokens

Un entrenamiento plano a baja resolución se estanca en precisión media. Rampa de 224 a 448 o nativa, luego añade splitting para tareas de lectura hasta unos 1280 píxeles en el lado largo. El conteo de tokens explica la mayor varianza, y los documentos necesitan píxeles.

### Run 2: encoder

Cambia al encoder contrastivo más fuerte a resolución nativa. Si el benchmark incluye preguntas de conteo o espaciales, concatena las características de un encoder auto-supervisado, como hacen las recetas centradas en visión. Reentrena el projector; el language model conserva sus adapters.

### Run 3: datos

Reemplaza los captions destilados por captions densos escritos por humanos donde puedas conseguirlos, y complementa con datos de instrucciones específicos de tarea para las preguntas de documentos. El resultado de referencia: un modelo entrenado con 712K imágenes con captions densos y sin datos destilados superó a un competidor mucho más grande en cada benchmark listado. La densidad del caption gana a la cantidad de captions, que gana a la conveniencia de la destilación.

### Lo que no corres

Una ablación del connector. Varios estudios controlados lo sitúan dentro de un punto a un conteo de tokens fijo; el conteo de tokens es la perilla, y la ejecución 1 ya la giró.

### Cómo mantener las ejecuciones comparables

Un eje por ejecución, el mismo eval, la misma semilla donde el framework lo permita, y un registro del mix de datos y del schedule de resolución de cada uno. Una ejecución que cambió dos cosas no se le puede atribuir a ninguna de las dos.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué responde el benchmark de documentos más a la resolución que el general? Esperado: la lectura necesita píxeles por carácter; las preguntas generales necesitan semántica que el codificador ya lleva a baja resolución.
- **Nivel 3:** ¿Qué compra una rampa de resolución sobre una resolución alta plana? Esperado: alineación más rápida al inicio y un punto final más alto; las ablaciones muestran que los schedules planos se estancan en precisión media.
- **Nivel 4:** No puedes conseguir captions humanos a tiempo. ¿Cuál es el siguiente mejor movimiento de datos? Esperado: filtra los captions destilados por grounding contra la imagen con un checker contrastivo y descarta la cola sin grounding; la densidad importa, pero la densidad sin grounding enseña alucinación.
- **Nivel 4:** Si aparece una cuarta ejecución, ¿es el connector o el language model? Esperado: el language model, si la memoria permite uno más grande; eleva el razonamiento en puntos enteros, mientras que el connector mueve una fracción de uno.

## Respuestas incorrectas

- "Empieza por el connector; es el más barato de reentrenar." Barato e inútil: a un conteo de tokens fijo mueve las puntuaciones en cerca de un punto en cada estudio controlado.
- "Genera más captions con un modelo propietario más fuerte." Los captions destilados heredan alucinaciones; la comparación de referencia muestra captions densos escritos por humanos ganando a la destilación en todos lados.
- "Entrena más tiempo con las mismas settings." Las ablaciones sitúan la brecha en resolución, encoder y datos, no en pasos; más pasos a baja resolución plana se estancan.

## Enseñado en

La [lección de recetas open-weight](../../../phases/12-multimodal-ai/07-open-weight-vlm-recipes/) da el espacio de diseño de cinco ejes y las tablas de ablación, y la [lección de LLaVA](../../../phases/12-multimodal-ai/05-llava-visual-instruction-tuning/) muestra el esquema de tiling que añade la ejecución de resolución.