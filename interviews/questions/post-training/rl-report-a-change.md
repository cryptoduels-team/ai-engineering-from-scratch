---
id: rl-report-a-change
title: Review a claimed RL speedup before it becomes a default
card: post-training
kind: design
level: 3
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [design-review, ml-depth]
tags: [experiment-hygiene, seeds, benchmarking, thermal, miles]
minutes: 12
lessons: []
manuals: [miles-101#s-repeat-a-run, miles-101#s-keep-runs-comparable, miles-101#s-ref-lab-notes, miles-101#s-choose-what-to-offload]
practice: []
cheatsheet: [miles-rl]
related: [scenarios/prefix-cache-inflated-benchmark]
updated: 2026-11-03
---

Un ingeniero te muestra dos ejecuciones de entrenamiento RL. El nuevo, con una setting de offload cambiada, terminó sus rollouts un doce por ciento más rápido y terminó con una reward unos centésimas más alta que el viejo. Quieren enviar el cambio como el nuevo valor predeterminado. Diseña la revisión: ¿qué pides antes de confiar en cualquiera de los dos números?

## Respuesta corta

Pide la dispersión de la referencia antes de leer el cambio. En las tres semillas baseline del manual la reward final osciló entre 0.736 y 0.766, así que una ganancia de unos centésimas en una semilla está dentro del ruido. Luego pregunta qué más difería: el primer par de offload del manual también cambió la fracción de memoria del engine y comparó números de paso distintos, y su doce por ciento se encogió a uno a tres por ciento en un par del mismo día que cambió una sola setting. Exige dos semillas, un cambio por ejecución, los mismos números de paso, y tiempos de pasos que ninguna pausa térmica haya tocado.

## Respuesta completa

### Conoce el ruido primero

Tres ejecuciones de una receta, sin cambiar nada salvo la semilla:

| Semilla | Reward, primeros 8 pasos | Reward, últimos 8 pasos |
|---|---|---|
| default | 0.636 | 0.758 |
| 2 | 0.653 | 0.736 |
| 3 | 0.614 | 0.766 |

Los tres aprendieron, y la reward final aun así se dispersó en 0.03. La regla del manual: un cambio de 0.01 en una semilla no te dice nada, y un cambio de 0.05 en dos semillas vale una tercera ejecución.

### Un cambio por ejecución

La primera comparación de offload del manual mostró un rollout 12 por ciento más rápido. Las dos ejecuciones también usaban fracciones de memoria de engine distintas, y sus pasos limpios eran pasos distintos. En el único paso que estaba limpio en ambas ejecuciones, la ejecución más rápida escribió respuestas de 599 tokens contra 695, y el tiempo de rollout sigue la longitud de la respuesta. Un par del mismo día que cambió solo la setting de offload midió uno a tres por ciento.

### Compara los mismos pasos

Las respuestas se acortan a medida que el modelo aprende, así que el tiempo de rollout baja a lo largo de una ejecución. La misma setting dio una mediana de rollout de 47.5 segundos sobre 48 pasos en una ejecución y 59.1 segundos sobre los 6 pasos limpios de otro; en los mismos 6 números de paso la primera ejecución tomó 60.9. Las medianas sobre pasos distintos difieren por esa razón sola.

### Tiempo solo de pasos limpios

La GPU del manual alcanzó 84 C bajo carga, y una guarda pausó el contenedor hasta que enfrió a 74 C. Una pausa añade tiempo de wall-clock a la fase en la que cae. Reporta tiempos de pasos cuya ventana no solapó ninguna pausa, y mantén el log de pausas al lado del log de la ejecución.

### Qué registrar de cada ejecución

El digest de la imagen y el commit del framework, el comando completo, la semilla, un archivo de log por ejecución, la temperatura de la GPU y las pausas, y el exit code. Una ejecución que no puedas comparar no enseña nada.

### La lista de verificación de revisión

1. Dos semillas del cambio, comparadas contra la dispersión de las semillas de la referencia, no contra una ejecución baseline.
2. Una setting cambiada, con todo lo demás idéntico, la fracción de memoria incluida.
3. Tiempos de rollout sobre los mismos números de paso, solo de pasos limpios.
4. Una reward leída como media sobre varios pasos, no desde el último paso.
5. Una reclamación solo cuando el cambio cae fuera de la dispersión.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué comparar contra la dispersión de varias semillas baseline y no contra el mejor baseline? Esperado: el mejor baseline es una extracción afortunada; la dispersión es el piso de ruido, y un cambio debe superarlo.
- **Nivel 3:** La ejecución nueva no tiene pasos limpios, porque cada rollout solapó una pausa. ¿Qué puedes reportar aun así? Esperado: resta el tiempo de pausa de cada paso y di qué hiciste, como hizo el manual para una ejecución, y marca el resultado como no confirmado.
- **Nivel 4:** ¿Cómo testearías un cambio de pérdida o de reward sin pagar por nuevos rollouts? Esperado: guarda los samples de rollout de una ejecución y repídelos solo con el trainer; cada replay ve los mismos samples, así que una diferencia viene del cambio.
- **Nivel 4:** Dos semillas muestran una ganancia fuera de la dispersión, pero la brecha del paso 0 también se movió. ¿Qué sigue? Esperado: el cambio tocó el setup, no solo la setting; verifica que ambas ejecuciones cargan el mismo modelo y sampler antes de atribuir la ganancia.

## Respuestas incorrectas

- "Doce por ciento está muy por encima del ruido, envíalo." El doce por ciento del manual vino de dos settings cambiadas a la vez y de números de paso distintos; una sola setting dio uno a tres por ciento.
- "Promedia el tiempo de rollout sobre todo el run." La mediana sigue la longitud de la respuesta, que baja a medida que el modelo aprende; compara los mismos números de paso.
- "Una semilla basta cuando la ganancia es clara." Las tres semillas baseline terminaron 0.03 separadas sin cambiar nada; unos centésimas en una semilla se sientan dentro de eso.

## Enseñado en

La [sección 5.3 de Miles 101](../../../manuals/miles-101/sections/5-3-repeat-a-run.md) da la dispersión de semillas y la regla de paso limpio, la [sección 7.2](../../../manuals/miles-101/sections/7-2-keep-runs-comparable.md) lista qué registrar, y [las notas de lab](../../../manuals/miles-101/sections/r-3-lab-notes.md) explican por qué el primer par de offload no sostiene.