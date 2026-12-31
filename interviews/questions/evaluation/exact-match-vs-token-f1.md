---
id: exact-match-vs-token-f1
title: Exact match gives zero to a correct answer
card: evaluation
kind: concept
level: 1
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer, ai-data-engineer]
rounds: [screen, ml-breadth]
tags: [exact-match, token-f1, normalization, metrics]
minutes: 5
lessons: [phases/05-nlp-foundations-to-advanced/27-llm-evaluation-frameworks, phases/19-capstone-projects/41-eval-pipeline]
manuals: []
practice: []
cheatsheet: [llm-evaluation]
related: [evaluation/tokenizer-is-the-benchmark]
updated: 2026-11-03
---

Tu sistema de question answering retorna "June 29th, 2007." La referencia dice "June 29, 2007." Un compañero reporta que este caso recibe un cero y te pide reemplazar todo el eval con token F1. ¿Qué les dices?

## Respuesta corta

Ambas métricas son correctas para formas de respuesta distintas. Exact match compara la cadena completa tras normalización, así que un carácter extra lo pone en cero. Token F1 compara las bolsas de tokens, así que este par puntúa cerca del 75 por ciento. Primero agrega normalización a exact match, luego elige la métrica por la forma de las respuestas que calificas.

## Respuesta completa

### Qué compara cada métrica

Exact match normaliza ambos lados y luego pide igualdad. El eval de exact match del capstone pone en minúsculas, hace strip de los extremos, colapsa corridas de espacios en blanco y quita la puntuación terminal final cuando los dos lados solo difieren en ella. Después de ese paso "Paris", "Paris." y "  paris  " cuentan todos como la misma respuesta. El sufijo en "29th" no es puntuación, así que este par aún falla.

Token F1 divide ambos lados en tokens, cuenta la intersección de multiconjuntos, y toma la media armónica de la precisión y el recall. Perdona el orden de palabras y la paráfrasis. Se deja engañar por el solapamiento léxico: una predicción que comparte la mayoría de los tokens con la referencia pero cambia un hecho aún puntúa alto.

### Cuál usar

| Forma de respuesta | Métrica |
|---|---|
| Una fecha, un número, una letra, una etiqueta | Exact match con normalización |
| Una frase corta con varias redacciones válidas | Token F1, mejor score sobre todas las referencias |
| Una oración o un párrafo | Token F1 como piso, un evaluador calibrado para el significado |

### Por qué no cambiar todo

Token F1 paga por palabras compartidas, no por corrección. Una respuesta larga que repite la pregunta y luego da la entidad equivocada puede puntuar más alto que una respuesta corta correcta. Mantén exact match donde la respuesta es determinista. Usa token F1 donde la paráfrasis es normal. Usa un evaluador donde solo cuenta el significado, y calíbralo primero.

## Preguntas de seguimiento

- **Nivel 1:** ¿Qué significa un token F1 de uno? Esperado: la predicción y la referencia tienen el mismo multiconjunto de tokens tras normalización, en cualquier orden.
- **Nivel 2:** La referencia es "Paris" y la predicción es "Paris." ¿Qué métrica falla sin normalización? Esperado: exact match; con la regla de la puntuación terminal final pasa.
- **Nivel 2:** ¿Cuándo tomas el mejor score sobre varias referencias? Esperado: cuando una pregunta tiene más de una cadena de respuesta válida; las métricas F1 y ROUGE-L toman el target de mayor score.
- **Nivel 3:** Token F1 es alto y la respuesta está mal. ¿Cómo pasó eso? Esperado: solapamiento léxico con contenido equivocado, como una entidad equivocada dentro de una oración que comparte la mayoría de los tokens con la referencia; califica la entidad con exact match o usa un evaluador.

## Respuestas equivocadas

- "Exact match está roto, así que quítalo." Exact match con normalización es la métrica correcta para fechas, números y letras de opción múltiple; el paso faltante es la normalización.
- "Token F1 entiende el significado." Cuenta tokens compartidos; dos respuestas sin tokens compartidos pueden ser ambas correctas, y una respuesta equivocada puede compartir la mayoría de los tokens.
- "Un humano daría esto 100, así que usa siempre un judge." Un evaluador cuesta dinero y necesita una ejecución de calibración; para una fecha, el exact match normalizado es gratis y exacto.

## Enseñado en

La [lección de frameworks de evaluación de LLMs](../../../phases/05-nlp-foundations-to-advanced/27-llm-evaluation-frameworks/) abre con este par, y el [capstone del pipeline de eval](../../../phases/19-capstone-projects/41-eval-pipeline/) da las reglas de normalización para exact match y token F1.