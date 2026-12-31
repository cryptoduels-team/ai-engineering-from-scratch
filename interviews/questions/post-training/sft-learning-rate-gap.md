---
id: sft-learning-rate-gap
title: Reusing the pretraining learning rate for SFT
card: post-training
kind: concept
level: 2
roles: [applied-ai-engineer, ai-data-engineer]
rounds: [ml-depth, debugging]
tags: [sft, learning-rate, catastrophic-forgetting, epochs]
minutes: 8
lessons: [phases/10-llms-from-scratch/06-instruction-tuning-sft]
manuals: []
practice: []
cheatsheet: [llm-pipeline-capstone]
related: [post-training/sft-data-quality-wins]
updated: 2026-11-03
---

Un colega copia la configuración de preentrenamiento a una ejecución de SFT: el mismo learning rate pico, el mismo warmup, tres épocas sobre 27,000 ejemplos. La pérdida en el set de SFT baja rápido y todos están contentos. ¿Qué esperas ver cuando testees el modelo, y qué cambias?

## Respuesta corta

Espera olvido catastrófico: el modelo responde en el formato de entrenamiento, pero su pérdida sobre texto crudo sube y empeora en código, matemáticas y cualquier cosa fuera del set. El preentrenamiento usó una tasa pico unas quince veces más alta que el valor de SFT en la lección, 3e-4 contra 2e-5. Corta la tasa al rango de 1e-5 a 5e-5, mantén una a tres épocas, y rastrea la pérdida de texto crudo al lado de la pérdida de SFT.

## Respuesta completa

### Dos regímenes muy distintos

| Setting | Preentrenamiento | SFT |
|---|---|---|
| Learning rate pico | 3e-4 | 2e-5 |
| Épocas | 1 | 2 |
| Pasos de warmup | 2,000 | 0 a 100 |
| Datos | 2T tokens | 27,000 ejemplos |

La ejecución de SFT ajusta un modelo que ya funciona. Un paso grande sobrescribe las características preentrenadas con los patrones de un set pequeño.

### Cómo ver el daño

Reserva una porción de texto crudo y mide su pérdida next-token antes y después de SFT. La regla de la lección: una subida de más de 10 a 15 por ciento significa que la ejecución es demasiado agresivo. Baja la tasa o las épocas. Corre un eval pequeño en tareas fuera del set de SFT también.

### Tres mitigaciones

1. Una tasa de aprendizaje bajo, 1e-5 a 5e-5.
2. Entrenamiento corto, 1 a 3 épocas. Más de 3 épocas en un set pequeño lleva a memorización, y el modelo repite ejemplos de entrenamiento palabra por palabra.
3. Un mix de 2 a 5 por ciento de texto crudo de preentrenamiento en los lotes de SFT, sin máscara, para que el modelo conserve su habilidad general.

### Por qué la curva de pérdida engaña

Una caída rápida de la pérdida de SFT a una tasa alta es sobreajuste al set, no aprendizaje. El ejercicio de la lección compara 1e-4, 2e-5 y 1e-6: la tasa alta cae rápido y termina más arriba, la baja apenas se mueve, y el valor intermedio es el punto dulce.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué una tasa que funciona para preentrenamiento destruye una ejecución de SFT? Esperado: el preentrenamiento arranca desde ruido y promedia sobre trillones de tokens; SFT arranca desde un modelo que funciona y un set pequeño, así que cada paso grande sobrescribe features que el set no cubre.
- **Nivel 2:** ¿Cuántas épocas, y cómo lo decides? Esperado: una a tres; para cuando la pérdida de instrucciones reservada deja de mejorar y la pérdida de texto crudo no ha subido pasado el presupuesto.
- **Nivel 3:** La pérdida de texto crudo subió en un cuarto, pero al equipo de producto le gustan las respuestas. ¿Lo envías? Esperado: no tal cual; el modelo perdió habilidad general que los usuarios van a chocar; rehazlo con una tasa más baja o un mix de preentrenamiento y compara en un eval fuera del set.
- **Nivel 3:** ¿Cómo cambia este panorama LoRA? Esperado: los pesos base se quedan congelados, así que el daño está acotado al adapter y un merge es reversible; el adapter además tolera una tasa más alta que un update completo.

## Respuestas incorrectas

- "La pérdida de SFT bajó, así que el run funcionó." La pérdida sobre el set no dice nada de lo que el modelo olvidó; mide la pérdida de texto crudo y un eval fuera del set.
- "Haz warmup de 2,000 pasos, como el preentrenamiento." El set de SFT da pocos pasos en total; la lección usa de 0 a 100 pasos de warmup.
- "Usa una tasa más alta para terminar más rápido, los datos son pequeños." Una tasa alta en un set pequeño sobreajusta y sobrescribe el conocimiento preentrenado; los datos pequeños necesitan pasos más pequeños, no más grandes.

## Enseñado en

La [lección de SFT](../../../phases/10-llms-from-scratch/06-instruction-tuning-sft/) compara los hiperparámetros de preentrenamiento y SFT y mide el olvido con una pérdida de texto crudo.