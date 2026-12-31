---
id: human-captions-beat-distillation
title: Dense human captions or two million distilled ones
card: multimodal
kind: tradeoff
level: 3
roles: [ai-data-engineer, applied-ai-engineer]
rounds: [system-design, ml-breadth]
tags: [data-quality, captions, distillation, grounding]
minutes: 12
lessons: [phases/12-multimodal-ai/07-open-weight-vlm-recipes, phases/04-computer-vision/25-vision-language-models, phases/12-multimodal-ai/05-llava-visual-instruction-tuning]
manuals: []
practice: []
cheatsheet: [vlm-model-families]
related: [multimodal/which-knob-first]
updated: 2026-11-03
---

Puedes gastar tu presupuesto de datos en una de dos cosas: hacer que un modelo propietario fuerte escriba captions para dos millones de imágenes, o pagar a personas para que describan setecientas mil imágenes en detalle hablando un minuto o más sobre cada una. ¿Cuál eliges para un nuevo modelo vision-language, y cuál es la evidencia?

## Respuesta corta

Paga a las personas. El resultado de referencia es un modelo entrenado con 712K imágenes con captions densos y sin captions destilados que supera a un modelo mucho más grande en 11 de 11 benchmarks. Los captions densos escritos por humanos llevan de 5 a 10 veces la información de un caption corto de web y permanecen anclados a la imagen, mientras que los captions destilados heredan las alucinaciones del modelo que los escribió; cerca del 12 por ciento de los pares crawled ya describen cosas que no están en la imagen. La densidad del caption gana a la cantidad de captions, que gana a la conveniencia de la destilación.

## Respuesta completa

### La evidencia

- La receta de captions densos: los anotadores describieron cada imagen por uno a tres minutos en voz, transcrita a texto, lo que dio 712K imágenes con captions densos. El modelo de 72B entrenado con ellas superó a un competidor de 90B en cada uno de los 11 benchmarks. La diferencia no era la arquitectura.
- Otros dos datasets siguieron el mismo camino con captions mixtos humanos y sintéticos, y la tendencia entre ellos es que gana la densidad.
- El primer set de instrucciones visuales fue escrito por un modelo solo de texto a partir de captions y cajas sin ver la imagen, 158k turnos; funcionó para desbloquear el diálogo, con ruido.

### Por qué la densidad gana al volumen

Un caption denso de 80 a 300 tokens nombra objetos, conteos, relaciones, texto en la imagen y contexto; un alt text de web nombra una sola cosa. Para alignment e instruction tuning el modelo aprende de lo que el caption dice sobre la imagen, así que la información por imagen es la moneda, no el conteo de imágenes.

### Por qué la destilación es arriesgada

El modelo que escribe no ve lo que no ve. Alucina contenido plausible, y el estudiante aprende a alucinar con la misma confianza. Un benchmark construido con datos similares no lo castiga; los usuarios en producción sí.

### Cuándo la destilación todavía tiene un lugar

- Bootstrapping rápido de un dominio nuevo, antes de que lleguen los datos humanos.
- Generar preguntas y respuestas a partir de un caption escrito por humanos, lo que mantiene el anclaje en el caption.
- Filtrada: puntúa cada caption sintético contra la imagen con un checker contrastivo y descarta la cola sin anclaje.

### Qué hacer con el presupuesto

Captions densos escritos por humanos para las etapas de alignment e instrucciones, datos de instrucciones específicos de tarea encima, y datos sintéticos solo donde un caption humano los ancla. Mide el grounding en un set humano etiquetado reservado, no solo la precisión en benchmarks.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué importó la recolección basada en voz? Esperado: las personas dicen mucho más en un minuto que lo que escriben, así que los captions son largos y específicos a un costo que escala.
- **Nivel 3:** ¿Cómo verificas que un caption sintético está bien anclado? Esperado: embebe la imagen y el caption con un checker contrastivo y marca la baja similitud, luego lee una muestra; descarta o reescribe la cola.
- **Nivel 4:** ¿Cómo le demostrarías a un escéptico que la ganancia es de datos y no del tamaño del modelo? Esperado: la comparación de referencia superó a un modelo más grande; réplica a un solo tamaño con dos mixes de datos y el mismo codificador, connector y schedule.
- **Nivel 4:** ¿En cuál de las tres etapas del pipeline rinden más los captions densos? Esperado: en el alignment y la primera etapa de instrucciones, donde el projector y el language model aprenden qué contiene una imagen; los datos específicos de tarea rinden en la última etapa.

## Respuestas incorrectas

- "Dos millones de captions superan a setecientas mil; gana más datos." El resultado de referencia superó a un modelo más grande con menos captions, más densos y mejor anclados; el volumen de captions flacos o alucinados no es sustituto.
- "Los captions del modelo fuerte son mejores que lo que escriben los anotadores." Son más largos que los captions de web pero no están anclados; el modelo describe lo que espera, y el estudiante aprende el mismo hábito.
- "La calidad del caption solo importa para tareas de captioning." El modelo de referencia ganó en cada benchmark, razonamiento y lectura incluidos, porque la etapa de alignment aprendió más sobre cada imagen.

## Enseñado en

La [lección de recetas open-weight](../../../phases/12-multimodal-ai/07-open-weight-vlm-recipes/) da el resultado de captions densos y el eje de datos, la [lección de vision-language models](../../../phases/04-computer-vision/25-vision-language-models/) cuantifica los pares sin anclaje, y la [lección de LLaVA](../../../phases/12-multimodal-ai/05-llava-visual-instruction-tuning/) muestra los datos de instrucciones generados que iniciaron el campo.