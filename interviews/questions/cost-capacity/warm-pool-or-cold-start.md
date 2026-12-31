---
id: warm-pool-or-cold-start
title: A warm replica all night, or a cold start at eight
card: cost-capacity
kind: tradeoff
level: 2
roles: [inference-engineer, applied-ai-engineer, forward-deployed-ai-engineer]
rounds: [system-design, ml-breadth]
tags: [cold-start, warm-pool, serverless, scale-to-zero]
minutes: 10
lessons: [phases/17-infrastructure-and-production/10-cold-start-mitigation]
manuals: [vllm-101#s-run-vllm-in-production]
practice: []
cheatsheet: [llm-cost-caching, serving-engines-compared]
related: [cost-capacity/batch-lane-triage]
updated: 2026-11-03
---

Tu endpoint serverless escala a cero durante la noche. La primera request de la mañana espera minutos mientras carga un modelo 70B, y el producto quiere el primer token dentro de dos segundos. Un ingeniero quiere una réplica que nunca duerma. Otro la llama una GPU quemando dinero toda la noche. Zúzlenlo.

## Respuesta corta

Los dos tienen razón, y la decisión es aritmética por ruta. Una réplica cálida cuesta una hora GPU cada hora haya quien llame o no, y elimina un cold start de varios minutos para un modelo grande. Una ruta interactiva con un objetivo de primer token estrecho sobre un modelo grande necesita la réplica cálida, mientras que un modelo pequeño con un cold start de segundos, o una ruta de fondo que tolera minutos, escala a cero. Luego achica el cold start mismo, para que menos rutas necesiten una réplica cálida en absoluto.

## Respuesta completa

### De qué está hecho un cold start

La anatomía de la lección para un modelo 70B en un nodo nuevo: provisión del nodo 45 a 60 segundos, pull de la imagen 120 a 300 segundos, pesos a la memoria GPU 45 a 120 segundos, init del motor 10 a 30 segundos. La suma es 220 a 510 segundos, que son 3 a 8 minutos antes de un token. El manual de vLLM midió una parte de eso en su propia máquina: 330 segundos para cargar 57 GiB de pesos.

### La aritmética del warm pool

La lección llama a la aritmética brutal en modelos pequeños y amable en los grandes. Pagas 0.85 a 1.50 dólares la hora para evitar un arranque de 30 segundos en un modelo pequeño, y unos 4 dólares la hora para evitar un arranque de 5 minutos en uno grande. Cinco productos con una réplica cálida cada uno son 3,600 horas GPU al mes, llamen o no. El umbral de la lección: un warm pool se vuelve obligatorio cuando el objetivo de primer token en P99 está bajo 60 segundos en un modelo de 70B o más.

### Tier las rutas

| Ruta | Política |
|---|---|
| chat en vivo, voice agent | una o dos réplicas cálidas |
| clasificación nocturna, batch | escala a cero, un cold start de minutos está bien |
| tenant premium | capacidad dedicada cálida |

### Achica el cold start

Cinco capas, cada una quitando una fase: una imagen de nodo pre-sembrada quita el pull de la imagen, el model streaming reduce a la mitad la carga de pesos, un snapshot de memoria GPU restaura el estado cargado en una fracción del tiempo, los warm pools esconden el resto, y la carga escalonada mantiene los pesos en memoria del host. La tabla de la lección lleva un cold start de 328 segundos a unos 15 segundos con las capas apiladas, una reducción de 22 veces. El manual de vLLM agrega la mitad operacional: mantén los pesos en disco local, mantén el compile cache en un volumen persistente, y mide un arranque frío y uno caliente por cada imagen nueva.

## Preguntas de seguimiento

- **Nivel 2:** ¿Qué rutas reciben una réplica cálida primero? Esperado: las interactivas con un objetivo de primer token estrecho sobre un modelo grande, como chat en vivo o un voice agent.
- **Nivel 2:** ¿De quién es más barato esconder el cold start, el de un modelo pequeño o el de uno grande? Esperado: en proporción, el del grande. Para un modelo pequeño pagas una hora GPU completa para evitar segundos, y para uno grande la misma hora evita minutos.
- **Nivel 3:** Nombra dos mitigaciones que quiten fases enteras del cold start. Esperado: una imagen de nodo pre-sembrada quita el pull de la imagen, y un snapshot de memoria GPU quita la mayor parte de la carga de pesos y del init.
- **Nivel 3:** ¿Cuál es la tasa de solicitudes de break-even para una réplica cálida? Esperado: la tasa por encima de la cual el costo de los cold starts, en solicitudes que pierden el objetivo, excede el precio horario de la GPU ociosa. El simulador de la lección lo calcula.

## Respuestas equivocadas

- "Mantén una réplica cálida en todas partes, es la respuesta simple." Es una hora GPU cada hora por producto. Cinco productos ociosos toda la noche cuestan miles de horas GPU al mes.
- "Escala a cero en todas partes y deja que el primer usuario espere." Una espera de primer token de minutos en una ruta interactiva es una caída, no una espera.
- "Una GPU más grande carga más rápido." La carga está limitada por el almacenamiento y el camino de copia. La corrección es dónde viven los pesos y si existe un snapshot.

## Enseñado en

La [lección de cold start](../../../phases/17-infrastructure-and-production/10-cold-start-mitigation/) da el costo de una réplica cálida y las cinco capas de mitigación, y la [sección de producción de vLLM 101](../../../manuals/vllm-101/sections/7-2-run-vllm-in-production.md) mide la carga de pesos y conserva el compile cache.