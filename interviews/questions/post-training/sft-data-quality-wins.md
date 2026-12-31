---
id: sft-data-quality-wins
title: A million scraped pairs or a small curated set
card: post-training
kind: tradeoff
level: 1
roles: [applied-ai-engineer, ai-data-engineer]
rounds: [screen, ml-breadth]
tags: [sft, data-quality, instruction-data, catastrophic-forgetting]
minutes: 8
lessons: [phases/10-llms-from-scratch/06-instruction-tuning-sft]
manuals: []
practice: []
cheatsheet: [llm-pipeline-capstone]
related: [post-training/sft-loss-mask]
updated: 2026-11-03
---

Tu equipo tiene un presupuesto para recolectar datos de SFT para un nuevo asistente. Un plan compra un millón de pares pregunta-respuesta scrapeados de la web. El otro plan paga a escritores hábiles por un set mucho más pequeño. ¿Qué plan eliges, y cómo lo argumentas?

## Respuesta corta

Elige el set más pequeño de escritores hábiles. SFT enseña un patrón de comportamiento, no hechos nuevos, así que unos pocos miles a pocas decenas de miles de ejemplos limpios bastan. Los puntos de referencia de la lección son unas 27,000 ejemplos curados para la primera etapa SFT de un chat model abierto mayor, y 52,000 pares generados que costaron unos 600 dólares y produjeron un asistente usable. El ruido en los pares scrapeados se aprende como comportamiento con el mismo peso que los buenos ejemplos.

## Respuesta completa

### Por qué un set pequeño basta

El modelo base ya conoce el lenguaje y los hechos del preentrenamiento. SFT concentra una habilidad latente: cuando aparece el marcador de asistente, responde. Ese patrón necesita muchos menos ejemplos que aprender hechos. La lección da de 20,000 a 100,000 pares elaborados como el rango que convirtió un modelo base en un asistente, y señala un estudio donde 1,000 ejemplos cuidadosamente elegidos igualaron sets mucho más grandes.

### Por qué el ruido daña más de lo que ayuda

Cada ejemplo es un objetivo. Respuestas vagas, incorrectas o groseras en un set scrapeado enseñan comportamiento vago, incorrecto o grosero, y el modelo no tiene forma de saber qué ejemplos confiar. SFT no tiene noción de una mejor respuesta. Esa comparación es lo que la preferencia tuning añade después.

### Qué significa calidad en la práctica

- Tareas y formatos diversos, no muchas copias de una sola forma.
- Respuestas que escribiría una persona cuidadosa, en la longitud y el tono que quieres en producción.
- Un chat template consistente, con los mismos marcadores de rol en cada ejemplo.
- Un filtro que suelta respuestas diminutas y baja diversidad de vocabulario antes del entrenamiento.

### Cuándo sí ayuda el volumen

Una vez que el formato está aprendido, más ejemplos limpios amplían la cobertura de tareas. Las 70,000 conversaciones compartidas que entrenaron un chatbot abierto temprano muestran que el volumen funciona cuando la fuente ya tiene forma de asistente. Mezcla 2 a 5 por ciento de texto crudo de preentrenamiento en los lotes, para que el modelo conserve su habilidad general.

## Preguntas de seguimiento

- **Nivel 1:** ¿Qué no le enseña SFT al modelo? Esperado: hechos nuevos; esos vienen del preentrenamiento, y SFT enseña el patrón de respuesta.
- **Nivel 2:** ¿Cómo detectas que un dataset enseña mal comportamiento antes de entrenar? Esperado: muestrea y léelo, puntúa longitud de respuesta y diversidad de vocabulario, revisa la ratio de instrucción a respuesta, y suelta la cola.
- **Nivel 2:** Después de SFT el modelo responde bien pero perdió algo de habilidad de código. ¿Qué en el plan de datos aborda eso? Esperado: mezcla unos pocos por ciento de texto crudo de preentrenamiento en los lotes de SFT y mantén la ejecución corta.
- **Nivel 3:** Los escritores producen respuestas largas y detalladas para todo. ¿Cuál es el riesgo? Esperado: el modelo aprende que la longitud es el patrón, y el preference tuning posterior puede amplificarla en verbosidad; ajusta la longitud de respuesta al producto.

## Respuestas incorrectas

- "Más datos siempre ganan en machine learning." SFT aprende un formato sobre un modelo que ya conoce el contenido; un millón de objetivos ruidosos enseña ruido como comportamiento.
- "Los datos generados no valen nada, solo cuenta la escritura humana." Los 52,000 pares generados de la lección produjeron un asistente usable por unos 600 dólares; la cuestión es el control de calidad, no la fuente.
- "Entrena más tiempo en el set pequeño para compensar su tamaño." Más de tres épocas en un set pequeño lleva a memorización, y el modelo repite ejemplos de entrenamiento palabra por palabra.

## Enseñado en

La [lección de SFT](../../../phases/10-llms-from-scratch/06-instruction-tuning-sft/) compara los tamaños de datasets de instrucciones reales y explica por qué la calidad importa más que la cantidad.