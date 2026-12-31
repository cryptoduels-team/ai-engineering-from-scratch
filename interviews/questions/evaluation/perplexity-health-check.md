---
id: perplexity-health-check
title: What a perplexity of 10 tells you
card: evaluation
kind: concept
level: 1
roles: [ai-evaluation-reliability-engineer, ai-data-engineer, applied-ai-engineer]
rounds: [screen, ml-breadth]
tags: [perplexity, language-modeling, sanity-check]
minutes: 5
lessons: [phases/10-llms-from-scratch/10-evaluation, phases/19-capstone-projects/73-perplexity-calibration]
manuals: []
practice: []
cheatsheet: [llm-evaluation]
related: [evaluation/perplexity-padding-and-shift]
updated: 2026-11-03
---

Un colega reporta que el checkpoint nuevo alcanza una perplexity de 10 en el texto held-out, mejor que la semana pasada, y lo quiere lanzar como el modelo más fuerte. ¿Qué significa el número, y qué no te dice?

## Respuesta corta

La perplexity es la exponencial de la log-verosimilitud negativa media por token. Un valor de 10 significa que en cada posición el modelo está tan incierto como una elección uniforme entre 10 opciones. Más bajo es mejor solo mientras el set de test y el tokenizador se mantengan fijos. No dice nada sobre seguimiento de instrucciones, razonamiento o precisión factual, así que trátala como un chequeo de cordura y corre los evals de tarea antes de lanzar.

## Respuesta completa

### La definición

```text
PPL = exp( -(1/N) * sum_i log P(token_i | context) )
```

Una perplexity de uno significa que el modelo asigna probabilidad uno a cada token real. Una perplexity igual al tamaño del vocabulario significa que el modelo es uniforme y no aprendió nada. Un base model fuerte sobre un corpus estándar se sienta alrededor de ocho a doce; uno malo sobre el mismo texto se sienta en cincuenta y más.

### Qué se le escapa

Un modelo puede alcanzar perplexity baja prediciendo bien los patrones comunes mientras es malo en los raros pero importantes. El número también ignora todo para lo que sirve un modelo de chat: seguir instrucciones, razonar y tener razón. Úsala para atrapar un checkpoint roto o un desajuste de tokenizer, no para elegir un ganador.

### Dos chequeos antes de confiar en ella

1. **Mismo texto, mismo tokenizer.** El número depende de ambos. Dos modelos medidos en sets held-out distintos no se pueden comparar.
2. **Conteo honesto.** Suma la pérdida sobre las posiciones de tokens reales y divide una vez al final. Las posiciones pad no deben estar en el denominador, y los logits en una posición predicen el token siguiente. Un valor por debajo de uno es imposible. Significa que la log-verosimilitud negativa sumada salió negativa, y la causa usual es un adapter que retornó log p en vez de negativa log p.

## Preguntas de seguimiento

- **Nivel 1:** ¿Qué valor de perplexity significa que el modelo nunca se sorprende? Esperado: uno, porque entonces cada token real tiene probabilidad uno.
- **Nivel 2:** Dos modelos fueron medidos en sets de test distintos. ¿Puedes comparar sus perplexities? Esperado: no; el número depende del texto y del tokenizador, así que mide ambos sobre el mismo set.
- **Nivel 2:** El adapter reporta una perplexity de 0.8. ¿Qué pasó? Esperado: la pérdida sumada es negativa, lo más probable porque el adapter retornó log p en vez de negativa log p; una perplexity por debajo de uno es imposible, así que se violó el contrato.
- **Nivel 3:** ¿Por qué el eval suma la pérdida sobre posiciones no pad y divide al final en vez de promediar perplexities por lote? Esperado: promediar por batch le da a cada token de un lote corto más peso que a cada token de un lote largo, y las posiciones pad encogen la pérdida; la suma sobre tokens reales coincide con la definición.

## Respuestas equivocadas

- "Menor perplexity significa un mejor asistente." Mide el encaje con la distribución del texto, no el seguimiento de instrucciones ni la corrección.
- "Las perplexities de dos papers son comparables." Dependen del set de test y del tokenizador, así que solo se sostienen las comparaciones en el mismo set.
- "Apunta a una perplexity cerca de uno." El texto held-out no es la salida propia del modelo; un valor cerca de uno sugeriría que el texto de test estaba en los datos de entrenamiento.

## Enseñado en

La [lección de evaluación](../../../phases/10-llms-from-scratch/10-evaluation/) presenta la perplexity como un chequeo de salud rápido, y el [capstone de perplexity y calibración](../../../phases/19-capstone-projects/73-perplexity-calibration/) da la computación a nivel de corpus y su contrato.