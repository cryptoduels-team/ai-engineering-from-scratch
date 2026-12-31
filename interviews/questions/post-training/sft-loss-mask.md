---
id: sft-loss-mask
title: Why the SFT loss skips the instruction tokens
card: post-training
kind: concept
level: 1
roles: [applied-ai-engineer, ai-data-engineer]
rounds: [screen, ml-depth]
tags: [sft, loss-mask, instruction-tuning, chat-template]
minutes: 6
lessons: [phases/10-llms-from-scratch/06-instruction-tuning-sft, phases/19-capstone-projects/39-instruction-tuning-sft]
manuals: []
practice: []
cheatsheet: [llm-pipeline-capstone]
related: [post-training/sft-data-quality-wins, post-training/sft-learning-rate-gap]
updated: 2026-11-03
---

Haces fine-tuning de un modelo base para que siga instrucciones. El bucle de entrenamiento de un compañero computa cross-entropy sobre cada token de cada secuencia, los tokens de instrucción incluidos. ¿Es eso un problema? ¿Qué cambias, y por qué?

## Respuesta corta

Sí. Cuenta la pérdida solo sobre los tokens de respuesta. El usuario siempre proporciona la instrucción en tiempo de inferencia, así que un gradiente sobre ella le enseña al modelo a escribir preguntas, no a responderlas. Pon la etiqueta de cada posición de instrucción, cada posición de padding y el token de frontera de respuesta al ignore index, para que no sumen pérdida ni gradiente.

## Respuesta completa

### Qué hace la máscara

Cada ejemplo de SFT es una secuencia: la instrucción, un token de frontera, y la respuesta. El modelo aún ve toda la secuencia en el forward pass, así que la atención puede leer la instrucción. La pérdida cuenta solo las posiciones después de la frontera. En PyTorch copias `input_ids` en `labels` y sobrescribes las posiciones de instrucción, de frontera y de padding con `-100`, el `ignore_index` default de `cross_entropy`. Aplica el shift de una posición primero, luego la máscara, para que la máscara aterrice en los objetivos correctos.

### Por qué no es un pulido

Dos cosas salen mal sin la máscara. Primero, el modelo gasta capacidad en texto que el usuario siempre proporciona. Segundo, las posiciones de instrucción usualmente superan en número a las posiciones de respuesta, así que la pérdida de respuesta es una parte pequeña de la suma del gradiente. El learning rate efectivo sobre la parte que te importa es más bajo que el que fijaste.

### Divide por el conteo correcto

Promedia la pérdida enmascarada sobre el número de tokens de respuesta, no sobre la longitud de la secuencia. Una instrucción larga de otro modo diluiría la señal de una respuesta corta.

### Varios turnos

Con varios turnos de asistente en una conversación, la máscara es uno por cada turno de asistente y cero por cada turno de usuario. Imprime la columna de tokens al lado de la columna de etiquetas para un ejemplo antes de entrenar.

## Preguntas de seguimiento

- **Nivel 1:** ¿Qué posiciones reciben el ignore index? Esperado: la instrucción, el padding, y el token de frontera mismo; el modelo predice lo que sigue a la frontera, no la frontera.
- **Nivel 2:** ¿Por qué el modelo aún necesita la instrucción en el forward pass? Esperado: la respuesta está condicionada en ella a través de la atención; la máscara remueve su pérdida, no su contexto.
- **Nivel 2:** ¿Cómo verificas la máscara antes de una ejecución larga? Esperado: imprime los tokens al lado de las etiquetas para un ejemplo y confirma que solo las posiciones de respuesta llevan etiquetas reales, después del shift.
- **Nivel 3:** Un modelo base al que se le hace una pregunta sigue escribiendo más preguntas. ¿Qué cambia SFT, y qué no cambia? Esperado: enseña el patrón de conversación, así que el modelo responde después del marcador de respuesta; no añade hechos, esos vienen del preentrenamiento.

## Respuestas incorrectas

- "La pérdida sobre la instrucción es señal extra, así que consérvala." Entrena al modelo a generar instrucciones, y encoge la porción del gradiente que viene de la respuesta.
- "Divide la pérdida enmascarada por la longitud de la secuencia." Una instrucción larga diluiría entonces la señal de la respuesta; divide por el número de tokens de respuesta.
- "Mantén la pérdida sobre el marcador de respuesta, para que el modelo aprenda a emitirlos." El marcador es parte del template del prompt; el prompt lo proporciona, y el modelo predice lo que lo sigue.

## Enseñado en

La [lección de SFT](../../../phases/10-llms-from-scratch/06-instruction-tuning-sft/) construye la máscara de pérdida en numpy, y la [lección capstone de SFT](../../../phases/19-capstone-projects/39-instruction-tuning-sft/) construye la función de collate con el ignore index.