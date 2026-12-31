---
id: tokenizer-is-the-benchmark
title: BLEU 28.3 in one paper and 0.283 in another
card: evaluation
kind: debug
level: 2
roles: [ai-evaluation-reliability-engineer, ai-data-engineer, applied-ai-engineer]
rounds: [debugging, ml-depth]
tags: [bleu, rouge-l, tokenizer, reproducibility]
minutes: 8
lessons: [phases/19-capstone-projects/71-classical-metrics]
manuals: []
practice: []
cheatsheet: [llm-evaluation]
related: [evaluation/exact-match-vs-token-f1]
updated: 2026-11-03
---

Dos papers reportan BLEU sobre el mismo set de test. Uno dice 28.3 y el otro dice 0.283. Un tercer equipo reporta una puntuación de ROUGE-L diez puntos por debajo del tuyo sobre las mismas salidas. Tu manager pregunta cuál número está bien. ¿Cómo respondes?

## Respuesta corta

Todos pueden estar bien para configuraciones de métrica distintas. BLEU es una fracción, y un paper la multiplica por cien. ROUGE-L se mueve diez puntos cuando una biblioteca pone el texto en minúsculas y la otra no, o cuando las dos tokenizan distinto. Lee la configuración de la métrica antes de comparar, y en tu propio harness fija un tokenizador y una regla de smoothing y fíjalos con tests.

## Respuesta completa

### La escala

Los dos números de BLEU son el mismo score en dos escalas. Nada que depurar; escribe la escala junto a cada número que publiques.

### El tokenizador

El capstone usa un tokenizador para cada métrica: pasa el texto a minúsculas y conserva corridas de caracteres de palabra. Cada métrica lee los mismos tokens. Cambia el tokenizador y corres un benchmark distinto. La brecha de diez puntos en ROUGE-L es lo que se ve ese cambio cuando un lado conserva mayúsculas y el otro las descarta.

### Qué más hay dentro del número

- **BLEU-4** cuenta la precisión de n-gramas modificada para n de 1 a 4. El conteo de cada n-grama candidato se recorta a su conteo máximo en cualquier referencia, para que un candidato no gane repitiendo una frase. La penalización de brevedad baja la puntuación de un candidato más corto que la referencia. Agregar un smoothing sobre los conteos evita un registro de cero cuando ningún 4-grama hace match, y se mantiene cerca del valor sin smoothing en candidatos largos.
- **ROUGE-L** encuentra la subsecuencia común más larga. El recall es la longitud de la subsecuencia sobre la longitud de la referencia, la precisión es la misma sobre la longitud del candidato, y la puntuación es su F1.

### Qué hacer en tu harness

Escribe las métricas tú mismo para que un colega pueda auditarlas. Fíjalas con vectores de referencia de ejemplos resueltos, no de una biblioteca de terceros. Prueba los edge cases: predicción vacía, referencia vacía, sin tokens compartidos, un match exacto y una frase repetida.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué importa el clipping en BLEU? Esperado: un candidato que repite una frase coincidente inflaría la precisión de n-gramas; el clipping topa el conteo en el conteo de la referencia.
- **Nivel 2:** ¿Qué hace la penalización de brevedad? Esperado: baja la puntuación de un candidato más corto que la referencia, para que una salida corta no pueda ganar solo por precisión.
- **Nivel 3:** ¿Por qué se suma uno a los conteos de n-gramas? Esperado: un par sin 4-gramas coincidentes daría un registro de cero y una puntuación de cero; el smoothing mantiene la media geométrica finita y apenas mueve a los candidatos largos.
- **Nivel 3:** ¿Cómo mantienes tus números de métrica comparables a lo largo de un año de ejecuciones? Esperado: fija el tokenizador y el smoothing en el código, mantén vectores de referencia en los tests, y registra la versión de la métrica con cada leaderboard.

## Respuestas equivocadas

- "Usa la biblioteca que todos usan." Dos bibliotecas difieren diez puntos sobre las mismas salidas; aún necesitas saber qué tokenizer y casing aplicó cada una.
- "BLEU es viejo, déjalo." Aún respalda la mayoría de los números publicados; aprende a leerlo, luego apila encima métricas basadas en modelos.
- "Poner en minúsculas no puede mover un score diez puntos." El capstone reporta que sí lo hace para ROUGE-L entre dos bibliotecas; el casing cambia qué tokens hacen match.

## Enseñado en

El [capstone de métricas clásicas](../../../phases/19-capstone-projects/71-classical-metrics/) explica por qué el tokenizer es un contrato y cómo se computan BLEU y ROUGE-L.