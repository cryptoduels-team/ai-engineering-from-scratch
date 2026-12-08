---
id: hidden-state-drafts
title: Why a draft that reads hidden states accepts more
card: tokenization-decoding
kind: concept
level: 3
roles: [inference-engineer, applied-ai-engineer]
rounds: [ml-depth, design-review]
tags: [speculative-decoding, eagle, draft-model, tree-attention, exposure-bias]
minutes: 10
lessons: [phases/10-llms-from-scratch/15-speculative-decoding-eagle3, phases/10-llms-from-scratch/25-speculative-decoding, phases/07-transformers-deep-dive/16-speculative-decoding, phases/17-infrastructure-and-production/05-eagle3-speculative-decoding]
manuals: []
practice: []
cheatsheet: [speculative-decoding]
related: [tokenization-decoding/speedup-from-alpha]
updated: 2026-11-03
---

Recorre la línea desde un modelo draft pequeño aparte hasta la generación actual de drafts de hidden-state. ¿Qué limitación quitó cada paso, y por qué alimentarle al draft las features internas del verifier ayuda tanto?

## Respuesta corta

Un modelo pequeño aparte de la misma familia acepta alrededor de 0.6 de sus tokens, porque su distribución deriva de la del verifier. El primer draft de hidden-state lo reemplaza con una red de una o dos capas que lee las features de la última capa del verifier, así que el draft parte de la representación misma del verifier y la aceptación sube a 0.7 a 0.8. La segunda generación propone un árbol de candidatos y verifica cada rama en una pasada con una máscara de atención en forma de árbol, elevando la aceptación por token de camino aceptado arriba de 0.85. La tercera suelta la pérdida de match de features, entrena con predicción directa de tokens, y le alimenta al draft sus propias salidas previas durante el entrenamiento, lo cual quita el exposure bias y alcanza 0.88 a 0.92.

## Respuesta completa

### La progresión

| Generación | Draft | Aceptación | Costo de entrenamiento |
|---|---|---|---|
| Modelo pequeño aparte | un modelo más pequeño entrenado independientemente | 0.55 a 0.70 | ninguno |
| Heads extra sobre el verifier | varias cabezas de salida prediciendo posiciones adelante | 0.65 a 0.75 | ~1B tokens supervisados |
| Primer draft de hidden-state | una capa transformer sobre el hidden state final del verifier | 0.70 a 0.80 | ~60B tokens |
| Árbol de draft dinámico | lo mismo más un árbol de candidatos | 0.80 a 0.88 | ~60B tokens |
| Features multicapa más test en tiempo de entrenamiento | fusiona varias capas del verifier; entrenado sobre sus propias salidas | 0.88 a 0.92 | ~60 a 200B tokens |

### Por qué ayuda el hidden state

Un draft aparte re-deriva desde tokens crudos lo que el verifier ya computó. El hidden state final del verifier en la posición t es un resumen rico del prefijo, y una red diminuta que lo lee predice el siguiente token del verifier mucho mejor que un modelo pequeño que solo lee los ids de tokens. El draft se vuelve un lector del verifier en vez de una imitación de él.

### Qué agrega el árbol

Una cadena lineal de drafts muere en el primer error. Un árbol propone varios candidatos en cada profundidad, crece más ancho donde el draft está incierto y se mantiene estrecho donde está confiado, y el verifier puntúa cada nodo en una pasada forward con una máscara que deja que cada nodo atienda solo a sus ancestros. Gana el camino aceptado más largo. El costo de verificación apenas se mueve, porque sigue siendo una pasada forward.

### Qué corrige la tercera generación

Los drafts de hidden-state anteriores se entrenaban para matchear las features del verifier, lo cual plafonaba cuánto podía ayudar más dato. La tercera generación entrena con predicción de tokens directamente, y durante el entrenamiento le alimenta al draft sus propias predicciones previas a través de varios pasos, así como corre en inferencia. Eso alinea los inputs de entrenamiento con los inputs de inferencia y detiene la acumulación de errores, la misma corrección que el scheduled sampling dio a los modelos de secuencia. El reporte hasta 6.5 veces end-to-end en chat y una ganancia de throughput del 38 por ciento en un batch de 64 sobre un engine de producción.

### El draft es tan bueno como su tráfico

Un head de draft de propósito general entrenado con datos de chat cae a 0.4 a 0.6 de aceptación en tráfico médico, legal o de código. Un head específico de dominio lo recupera, y entrenar uno es un job ligero al lado del fine-tuning del verifier.

## Seguimientos

- **Nivel 3:** ¿Por qué matchear las features del verifier plafonó las primeras generaciones? Esperado: la pérdida de features le pide al draft reproducir hidden states en vez de predecir tokens, así que más datos de entrenamiento dejaron de ayudar; la tercera generación entrena con tokens.
- **Nivel 3:** ¿Qué es el exposure bias en este setting? Esperado: el draft fue entrenado con inputs del verifier teacher-forced y corre con sus propias salidas; el desajuste se compone a través de los pasos del draft.
- **Nivel 4:** ¿Qué cuesta el árbol? Esperado: una máscara de atención no causal que sigue la topología del árbol, keys y values extra almacenados para los nodos del árbol, y complejidad del scheduler; el verifier aún corre una vez.
- **Nivel 4:** ¿Cómo comparas el diseño de heads extra con el draft de hidden-state? Esperado: ningún segundo modelo que desplegar y serving más simple, contra una aceptación algo más baja y una etapa de fine-tuning supervisado sobre el verifier.

## Respuestas equivocadas

- "Un modelo draft aparte más grande es la palanca principal." La alineación con el verifier importa más que el tamaño; un draft de una capa sobre hidden states gana a un modelo independiente mucho más grande.
- "El draft de hidden-state cambia la distribución de salida del verifier para ganar aceptación." La regla de rechazo mantiene la salida exacta; el draft solo cambia con qué frecuencia acierta.
- "Un árbol necesita una pasada del verifier por rama." Todas las ramas se verifican en una pasada bajo la máscara del árbol.

## Enseñado en

La [lección de EAGLE-3](../../../phases/10-llms-from-scratch/15-speculative-decoding-eagle3/) recorre la progresión y el test en tiempo de entrenamiento, la [lección de speculative decoding de la Fase 10](../../../phases/10-llms-from-scratch/25-speculative-decoding/) explica el reuse de features y la verificación en árbol, la [lección de la Fase 7](../../../phases/07-transformers-deep-dive/16-speculative-decoding/) introduce las familias de draft, y la [lección de producción de EAGLE-3](../../../phases/17-infrastructure-and-production/05-eagle3-speculative-decoding/) cubre la deriva de dominio.