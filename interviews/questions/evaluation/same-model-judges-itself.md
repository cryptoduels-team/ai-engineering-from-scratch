---
id: same-model-judges-itself
title: The model that writes the answer grades it too
card: evaluation
kind: tradeoff
level: 2
roles: [ai-evaluation-reliability-engineer, applied-ai-engineer, agentic-ai-engineer]
rounds: [ml-depth, design-review]
tags: [llm-as-judge, self-preference, bias, calibration]
minutes: 8
lessons: [phases/05-nlp-foundations-to-advanced/27-llm-evaluation-frameworks, phases/10-llms-from-scratch/10-evaluation]
manuals: []
practice: []
cheatsheet: [llm-evaluation]
related: [evaluation/judge-calibration-before-trust]
updated: 2026-11-03
---

Tu producto genera respuestas con un modelo, y tu pipeline de eval las califica usando ese mismo modelo más una rúbrica. Los scores subieron después del último release y el equipo está complacido. Un revisor pregunta por qué la ganancia podría no ser real. ¿Cuál es el riesgo, y qué cambias?

## Respuesta corta

Un modelo que califica a su propia familia prefiere su propio estilo, así que la autoevaluación infla las puntuaciones en ~10 a 20 por ciento. La subida puede significar que al judge le gustan más las salidas nuevas, no que a los usuarios les gusten. Mueve el evaluador a una familia de modelos distinta, calíbralo contra etiquetas humanas, y puntúa la referencia y la versión nueva de nuevo bajo ese judge.

## Respuesta completa

### De dónde viene el sesgo

Un evaluador es un modelo con preferencias. Favorece respuestas más largas, respuestas de su propia familia de modelos y respuestas que coinciden con el estilo del prompt. Cuando el evaluador viene de la misma familia que el generador, cada release que mueve la salida hacia el gusto del evaluador parece una mejora. La lección lo llama auto preferencia y mide la inflación en ~10 a 20 por ciento.

### Por qué la nueva versión parecía mejor

Un release cambia el tono, la longitud y la estructura tanto como el contenido. El evaluador premia las primeras tres. Sin una señal separada no puedes decir cuál parte de la ganancia es contenido.

### Qué cambiar

1. Elige un evaluador de una familia de modelos distinta. Usa el modelo más barato que aún cumpla el umbral de calibración.
2. Calíbralo: etiqueta a mano al menos 50 casos, la lección usa 100, y exige una correlación de Spearman de 0.7 o más con el ranking humano.
3. Pontúa el release viejo y el nuevo bajo el mismo judge y reporta la diferencia, no el score absoluto.
4. Normaliza por longitud, o declara en la rúbrica que la longitud no cuenta.

## Preguntas de seguimiento

- **Nivel 2:** ¿Cuáles otros dos sesgos de judge nombra la lección junto a la auto preferencia? Esperado: el sesgo de posición en la comparación pareada y el sesgo de verbosidad hacia respuestas más largas.
- **Nivel 2:** El evaluador de otra familia es más barato pero correlaciona menos con las personas. ¿Cuál tomas? Esperado: el evaluador más barato que aún cumpla el umbral de calibración; bajo el umbral el número es ruido cualquiera que sea la familia.
- **Nivel 3:** No puedes cambiar la familia del evaluador este trimestre. ¿Qué limita el daño? Esperado: calibra contra etiquetas humanas y publica la correlación, normaliza por longitud, y lee solo cambios relativos bajo el evaluador congelado.
- **Nivel 3:** Después del cambio, ¿cómo distingues una ganancia real de una preferencia del evaluador? Esperado: ambas versiones puntuadas por el evaluador nuevo, la diferencia con un intervalo de confianza, y una porción etiquetada por humanos de los casos que más se movieron.

## Respuestas equivocadas

- "El judge tiene una rúbrica, así que su familia no importa." La rúbrica no elimina la preferencia por su propio estilo; la lección mide una inflación del 10 a 20 por ciento.
- "Usa el modelo más fuerte que tenemos como judge, que es el que lanzamos." La fuerza no elimina la auto preferencia; una familia distinta de fuerza similar es la corrección.
- "Los scores subieron, así que la calidad subió." La puntuación es un proxy; la salida puede haberse movido hacia lo que el evaluador premia, como la longitud y el tono.

## Enseñado en

La [lección de frameworks de evaluación de LLMs](../../../phases/05-nlp-foundations-to-advanced/27-llm-evaluation-frameworks/) lista la autoevaluación como una trampa, y la [lección de evaluación](../../../phases/10-llms-from-scratch/10-evaluation/) nombra la auto preferencia entre los modos de falla del judge.