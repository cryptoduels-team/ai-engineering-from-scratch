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

El reranker. En promedio el chunk gold aún llega al top 5, así que el recall se sostiene, pero se sienta más abajo en la lista, así que MRR cae, y el generador se queda grounded en lo que recibe. Confírmalo desde el trace por query: compara el rank del chunk gold antes y después del release, luego mira qué cambió en el reranker, como sus pesos, el tamaño de su pool de candidatos, o el orden de la query y el documento en el par.

## Respuesta completa

### Por qué el patrón apunta a una etapa

MRR es la media sobre queries de uno dividido entre el rank del primer documento relevante. Rank 1 contribuye 1.0, rank 2 contribuye 0.5, rank 10 contribuye 0.1, así que la métrica está dominada por el inicio de la lista. El recall at 5 es ciego a la posición dentro del top 5. Un movimiento en MRR con recall plano sugiere que el chunk correcto se movió hacia abajo dentro de la ventana, y la etapa que fija el orden dentro de la ventana es el reranker. Un promedio plano no lo prueba: una query puede perder su chunk gold del top 5 mientras otra gana uno. El trace de rank por query de abajo separa el movimiento del reranker de la pérdida de recuperación.

### La tabla completa

| Síntoma | Causa probable | Qué arreglar |
|---|---|---|
| Recall at k bajo, precision at k baja | el chunker cortó la respuesta, o el retriever no puede encontrarla | fronteras de chunk, o la modalidad de recuperación |
| Recall at k decente, MRR bajo | el chunk correcto está en el top k pero no en la posición 1 | el reranker |
| MRR alta, faithfulness baja | el generador inventa contenido con el contexto correcto delante | el prompt de generación, force cite o refuse |
| Faithfulness alta, relevancia baja | la respuesta está grounded pero fuera de tema | el query rewriter, o el prompt |
| Las cuatro altas, los usuarios siguen quejándose | el set de eval no es representativo | añade queries reales de usuarios a los qrels |

### Confirma, no adivines

Persiste el trace de métrica por query en cada run de CI. Luego la pregunta no es "qué número cayó" sino "qué queries cayeron, y a qué rank". Shortea por clase de query. Una caída confinada a una clase, como queries que llevan un símbolo literal, apunta a un cambio distinto que una caída a través de cada clase.

## Preguntas de seguimiento

- **Nivel 3:** El trace muestra el chunk gold en rank 3 solo para queries de identificador literal. ¿Qué sugiere el slice? Esperado: un cambio que dañó la señal léxica dentro del pool para esas queries; shortea por clase para encontrarlo en vez de promediarlo hacia afuera.
- **Nivel 3:** ¿Qué cambios de release pueden mover MRR mientras el recall at 5 se queda fijo? Esperado: cualquier cosa dentro del reranker: pesos nuevos, un pool de candidatos más pequeño, o la query y el documento swapeados en el par.
- **Nivel 4:** La faithfulness también cae mientras el recall y MRR están bien. ¿Dónde miras? Esperado: el prompt de generación, y el judge mismo, porque un judge de la misma familia de modelos califica su propio output demasiado bondadoso; califica a mano una muestra.
- **Nivel 4:** ¿Por qué mantener el trace por query en vez de los promedios? Esperado: un promedio de 90 por ciento esconde una clase que siempre falla, y cuando un usuario se queja puedes encontrar el qrel que matchea y ver si el eval lo habría atrapado.

## Respuestas incorrectas

- "El retriever regresionó." Nadie tocó el retriever y el recall at 5 no se movió; un promedio plano aún puede esconder una query que perdió su chunk gold, así que revisa el trace de rank por query antes de culpar a la recuperación.
- "El modelo empezó a alucinar." La faithfulness no se movió; el generador sigue grounded en lo que recibe.
- "Correlo de nuevo, es ruido." El eval es offline y determinista sobre el fixture; una métrica caída con las otras planas apunta a una etapa.

## Enseñado en

La lección de [evaluación de RAG](../../../phases/19-capstone-projects/68-rag-eval-precision-recall/) define MRR y da la tabla de síntomas.