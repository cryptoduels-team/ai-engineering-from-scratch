---
id: diagnose-from-the-metric-table
title: Recall holds, MRR drops, nobody touched the retriever
card: rag
kind: debug
level: 3
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, ml-depth]
tags: [rag-eval, mrr, recall, reranking, regression]
minutes: 10
lessons: [phases/19-capstone-projects/68-rag-eval-precision-recall]
manuals: []
practice: []
cheatsheet: [llm-evaluation, rag-production]
related: [rag/recall-at-k-first, rag/judge-grades-its-own-work]
updated: 2026-11-03
---

Después de un release, el eval nocturno de RAG muestra recall at 5 sin cambio y aún alto, MRR abajo desde la semana pasada, y faithfulness sin cambio. Nadie tocó el retriever. ¿Qué etapa sospechas, cómo lo confirmas, y qué habrían dicho otros patrones?

## Respuesta corta

El reordenador. En promedio el fragmento de referencia aún llega al top 5, así que la exhaustividad se sostiene, pero queda más abajo en la lista, así que MRR cae, y el generador sigue anclado en lo que recibe. Confírmalo desde la traza por consulta: compara la posición del fragmento de referencia antes y después del release, luego mira qué cambió en el reordenador, como sus pesos, el tamaño de su pool de candidatos, o el orden de la consulta y el documento en el par.

## Respuesta completa

### Por qué el patrón apunta a una etapa

MRR es la media sobre consultas de uno dividido entre la posición del primer documento relevante. La posición 1 contribuye 1.0, la posición 2 contribuye 0.5, la posición 10 contribuye 0.1, así que la métrica está dominada por el inicio de la lista. El recall at 5 es ciego a la posición dentro del top 5. Un movimiento en MRR con la exhaustividad plana sugiere que el fragmento correcto se movió hacia abajo dentro de la ventana, y la etapa que fija el orden dentro de la ventana es el reordenador. Un promedio plano no lo prueba: una consulta puede perder su fragmento de referencia del top 5 mientras otra gana uno. La traza de posición por consulta separa el movimiento del reordenador de la pérdida de recuperación.

### La tabla completa

| Síntoma | Causa probable | Qué arreglar |
|---|---|---|
| Exhaustividad at k baja, precisión at k baja | el troceador cortó la respuesta, o el recuperador no puede encontrarla | fronteras de fragmento, o la modalidad de recuperación |
| Exhaustividad at k decente, MRR bajo | el fragmento correcto está en el top k pero no en la posición 1 | el reordenador |
| MRR alta, fidelidad baja | el generador inventa contenido con el contexto correcto delante | el prompt de generación, obligar a citar o rechazar |
| Fidelidad alta, relevancia baja | la respuesta está anclada pero fuera de tema | el reescritor de consultas, o el prompt |
| Las cuatro altas, los usuarios siguen quejándose | el conjunto de evaluación no es representativo | añade consultas reales de usuarios a los qrels |

### Confirma, no adivines

Guarda la traza de métrica por consulta en cada corrida de CI. Luego la pregunta no es "qué número cayó" sino "qué consultas cayeron, y a qué posición". Divide por clase de consulta. Una caída confinada a una clase, como consultas que llevan un símbolo literal, apunta a un cambio distinto que una caída a través de cada clase.

## Preguntas de seguimiento

- **Nivel 3:** La traza muestra el fragmento de referencia en la posición 3 solo para consultas de identificador literal. ¿Qué sugiere ese corte? Esperado: un cambio que dañó la señal léxica dentro del pool para esas consultas; divide por clase para encontrarlo en vez de promediarlo hacia afuera.
- **Nivel 3:** ¿Qué cambios de release pueden mover MRR mientras el recall at 5 se queda fijo? Esperado: cualquier cosa dentro del reordenador: pesos nuevos, un pool de candidatos más pequeño, o la consulta y el documento intercambiados en el par.
- **Nivel 4:** La fidelidad también cae mientras la exhaustividad y MRR están bien. ¿Dónde miras? Esperado: el prompt de generación, y el juez mismo, porque un juez de la misma familia de modelos califica su propia salida demasiado bondadoso; califica a mano una muestra.
- **Nivel 4:** ¿Por qué mantener la traza por consulta en vez de los promedios? Esperado: un promedio de 90 por ciento esconde una clase que siempre falla, y cuando un usuario se queja puedes encontrar el qrel que coincide y ver si la evaluación lo habría atrapado.

## Respuestas incorrectas

- "El recuperador regresionó." Nadie tocó el recuperador y el recall at 5 no se movió; un promedio plano aún puede esconder una consulta que perdió su fragmento de referencia, así que revisa la traza de posición por consulta antes de culpar a la recuperación.
- "El modelo empezó a alucinar." La fidelidad no se movió; el generador sigue anclado en lo que recibe.
- "Córrelo de nuevo, es ruido." La evaluación es offline y determinista sobre el fixture; una métrica caída con las otras planas apunta a una etapa.

## Enseñado en

La lección de [evaluación de RAG](../../../phases/19-capstone-projects/68-rag-eval-precision-recall/) define MRR y da la tabla de síntomas.
