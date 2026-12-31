---
id: dpo-chosen-logprob-falls
title: Margin up, chosen answers down, in a DPO run
card: post-training
kind: debug
level: 3
roles: [applied-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, ml-depth]
tags: [dpo, degraded-chosen, over-optimization, length-bias]
minutes: 12
lessons: [phases/18-ethics-safety-alignment/03-direct-preference-optimization-family, phases/19-capstone-projects/40-dpo-from-scratch, phases/10-llms-from-scratch/08-dpo]
manuals: []
practice: [dpo-loss]
cheatsheet: [alignment-training, rlhf-dpo]
related: [post-training/dpo-implicit-reward]
updated: 2026-11-03
---

Durante una ejecución de DPO la pérdida baja y el reward margin que registra el trainer crece cada época. Aun así los samples del modelo se hacen más cortos y menos fluidos, y la política ahora da a las respuestas elegidas del entrenamiento una probabilidad más baja que la que tenían bajo la referencia. Explica el mecanismo y qué cambias.

## Respuesta corta

La pérdida de DPO solo le importa la diferencia de dos log ratios. Puede bajar la probabilidad de la respuesta elegida mientras la respuesta rechazada cae más rápido, y el margen sigue creciendo. Esta es la falla de degraded chosen response: la política mueve masa de probabilidad lejos de ambas respuestas de entrenamiento, a menudo hacia salidas cortas degeneradas. Registra la log-probabilidad absoluta del chosen, añade una penalización sobre movimientos a la baja del término chosen como hace la variante que preserva el comportamiento, o cambia a una pérdida con margen acotado, y mantén un eval de generación al lado del margen.

## Respuesta completa

### Por qué el margen puede mentir

El gradiente de DPO empuja hacia arriba el log ratio del chosen y hacia abajo el del rejected, pero solo su diferencia entra en la pérdida. Si las respuestas rechazadas son fáciles de suprimir, la forma más barata de crecer el margen es suprimirlas fuerte mientras las respuestas elegidas derivan hacia abajo también. La brecha de reward implícita tampoco está acotada: una preferencia débil puede producir una brecha arbitrariamente grande. Nada en la pérdida le pide a la política seguir generando las respuestas elegidas.

### Qué registras

- La log-probabilidad absoluta del chosen bajo la política, por época, al lado del margen. La función de margen del capstone reporta la diferencia; añade el término chosen solo.
- Longitudes de samples y un pequeño eval de generación. Un margen que crece mientras los samples se degradan es la firma.
- El KL hacia la referencia. El alejarse de ambas respuestas aparece como una distancia creciente.

### Los arreglos

1. Una penalización sobre movimientos a la baja de la log-probabilidad del chosen. La variante que preserva el comportamiento de la familia añade esa corrección y reporta una ganancia sobre DPO simple en tareas de razonamiento.
2. Un margen acotado. La variante de identity-mapping reemplaza el log sigmoid por un error cuadrático sobre un objetivo de uno sobre dos beta, de modo que la brecha y la fuerza de la preferencia se mantienen proporcionales.
3. Un beta conservador y early stopping, elegidos contra un eval de generación, no contra el margen de entrenamiento.
4. Mejores pares. Los pares donde ambas respuestas son raras bajo la referencia producen rewards implícitas arbitrarias; fíltralos.

### Por qué esto sigue siendo sobreoptimización

Los métodos de alignment directo remueven el reward model explícito, no el proxy. La cantidad que optimizan es una razón contra la referencia, y esa razón puede empujarse a lugares que los datos de preferencia nunca cubrieron. La misma curva de pico-y-colapso que muestran los reward models aparece aquí a través de presupuestos KL.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué importa la longitud en esta falla? Esperado: una respuesta rechazada larga tiene por construcción una log-probabilidad total más negativa, así que suprimirla es barato y la brecha crece por la razón equivocada; la normalización de longitud remueve ese incentivo.
- **Nivel 3:** ¿Cómo cambia el panorama una pérdida sin referencia y normalizada por longitud? Esperado: puntúa la log-probabilidad promedio por token con un margen, lo que remueve el sesgo de longitud y la referencia, pero también remueve el ancla, así que la deriva necesita su propia guarda.
- **Nivel 4:** ¿Qué variante eliges cuando las fuerzas de preferencia varían mucho entre pares? Esperado: la acotada; mantiene la brecha proporcional a la preferencia, de modo que los pares fuertes no saturan la pérdida y los pares débiles no explotan.
- **Nivel 4:** ¿Ayuda un beta más bajo aquí? Esperado: no; un beta más bajo deja que la política se mueva más lejos de la referencia por el mismo margen, lo que empeora la degradación.

## Respuestas incorrectas

- "El margen crece, así que el entrenamiento funciona; los samples son un problema de decoding." El margen puede crecer mientras ambas respuestas pierden probabilidad; el eval de generación es el objetivo, no el margen.
- "Sube beta hasta que los samples se recuperen." Un beta más alto frena la deriva pero no cambia la dirección del gradiente sobre el término chosen; la penalización sobre ese término sí.
- "Entrena más épocas; la probabilidad del chosen volverá." La pérdida no tiene ningún término que premie por sí solo una mayor probabilidad del chosen, así que más épocas empujan más lejos del mismo modo.

## Enseñado en

La [lección de la familia DPO](../../../phases/18-ethics-safety-alignment/03-direct-preference-optimization-family/) nombra esta falla del chosen y las variantes que la arreglan, y el [capstone de DPO](../../../phases/19-capstone-projects/40-dpo-from-scratch/) deriva el gradiente que empuja arriba el chosen y abajo el rejected.