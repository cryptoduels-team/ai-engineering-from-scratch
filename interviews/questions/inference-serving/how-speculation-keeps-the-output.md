---
id: how-speculation-keeps-the-output
title: How speculative decoding keeps the output the same
card: inference-serving
kind: concept
level: 2
roles: [inference-engineer, applied-ai-engineer]
rounds: [ml-depth, screen]
tags: [speculative-decoding, eagle3, ngram, acceptance, rejection-sampling]
minutes: 8
lessons: [phases/17-infrastructure-and-production/05-eagle3-speculative-decoding]
manuals: [vllm-101#s-how-speculative-decoding-checks-drafts, sglang-101#s-speculative-decoding, vllm-101#s-use-n-gram-speculation-for-copy-heavy-work]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

El speculative decoding promete varios tokens por paso sin cambio en lo que escribe el modelo. Explica cómo el motor mantiene esa promesa, de dónde viene la aceleración, y por qué la ganancia se encoge a medida que más usuarios comparten el servidor.

## Respuesta corta

Un modelo proponente de bajo costo predice varios tokens por adelantado, y el modelo objetivo se ejecuta una vez sobre todas las predicciones y computa su propia distribución en cada posición. Un muestreador de rechazo conserva cada predicción que el modelo objetivo apoya, muestrea un token correcto del modelo objetivo en el primer rechazo, y se detiene, así que una pasada de verificación da al menos un token y a lo más el número de predicciones más uno, con la misma distribución de salida que la decodificación simple. La ganancia viene del tiempo GPU ocioso: un lote de decodificación pequeño espera memoria, y a medida que el lote crece ese tiempo ocioso se va, de modo que las comprobaciones de predicciones rechazadas empiezan a costar cómputo real.

## Respuesta completa

### Predice, luego comprueba

Un paso de decodificación en un lote pequeño lee todos los pesos para producir un token por solicitud, y la mayor parte de la GPU está ociosa mientras espera memoria. La especulación usa ese tiempo ocioso. Con muestreo greedy una predicción se conserva solo si iguala al top token del modelo objetivo en esa posición. Con muestreo aleatorio la regla de rechazo mantiene la distribución de salida igual a la distribución del modelo objetivo. En SGLang los umbrales de aceptación usan por defecto 1.0, así que una solicitud greedy produce los mismos tokens que produciría sin especulación.

La longitud de aceptación es el número de tokens fijados por pase de verificación: los tokens propuestos que se aceptan más un token adicional del modelo objetivo. Una solicitud real de Qwen3-8B en nuestra L4 obtuvo unos 1.8 tokens por pase.

### Los proponentes

| Método | De dónde vienen las predicciones |
|---|---|
| `ngram` | texto anterior en la misma solicitud que coincide con los últimos tokens |
| `suffix` | un árbol de sufijos sobre prompts y respuestas anteriores |
| `eagle`, `eagle3` | una cabeza de propuesta pequeña que lee los estados ocultos del modelo objetivo |
| `*_mtp` | cabezas de predicción extra que vienen con algunos modelos |
| `draft_model` | un modelo pequeño separado |

El n-gram cuesta casi nada y no necesita pesos extra. Rinde cuando la respuesta copia el prompt: una edición de un documento, un resumen que cita la fuente, un cambio de código que mantiene la mayoría de las líneas, extracción de una entrada larga. En nuestra L4 con prompts aleatorios recortó el tiempo por token de 241.7 a 76.6 ms con un usuario, y a cuatro usuarios el P99 ITL subió de 290 a 1,691 ms. También apaga el async scheduling, con solo una advertencia en el registro. Una cabeza EAGLE3 necesita entrenamiento para tu target; la cabeza pública para Qwen3-8B tiene una capa y un vocabulario de propuesta de 32,000 tokens.

### Por qué la ganancia baja con la carga

El tiempo ocioso existe solo mientras el paso lee más memoria de la que computa. A medida que el lote crece, el paso hace más cómputo por cada byte, y el tiempo ocioso se va. Las comprobaciones de predicciones rechazadas entonces cuestan cómputo real. Un reporte muestra ambos extremos en la misma GPU y modelo: con lote de 1 la salida pasó de 42.0 a 92.5 tokens por segundo, y con concurrencia 20 cayó de 217.8 a 164.4. La respuesta del mantenedor fue que la especulación es para lotes pequeños. El modo dinámico sale de esta regla: fija el número de predicciones desde el tamaño del lote y deja de predecir para lotes grandes.

### La aritmética de la lección

Los tokens esperados por forward del modelo objetivo son 1 + K x alpha, con K la longitud del modelo proponente y alpha la tasa de aceptación. Para K de 5 y alpha de 0.7, con cerca de 10 por ciento de overhead de verificación, eso es 4.5 dividido entre 1.1, unas 4.1 veces. Las ganancias reales se agrupan alrededor de 2 a 3 veces, porque alpha rara vez está tan alta en tráfico de producción y el overhead crece con el lote. La lección pone el alpha de equilibrio a alta concurrencia cerca de 0.45 a 0.55.

### Qué vigilar

El motor exporta los tokens propuestos y los aceptados. Divide aceptados entre propuestos para la tasa de aceptación, y lee el promedio de tokens por paso. Una tasa de aceptación alta sin ganancia en el tiempo por token significa que el lote ya está limitado por cómputo.

## Seguimientos

- **Nivel 2:** ¿Qué proponente no necesita un modelo extra, y cuándo rinde? Esperado: el n-gram, que casa los últimos tokens de la salida contra texto anterior en la solicitud; rinde para ediciones, citas, cambios de código y extracción, y falla en chat abierto.
- **Nivel 3:** La aceptación es alta pero el tiempo por token no bajó. ¿Qué te dice eso? Esperado: el lote ya está limitado por cómputo; el tiempo de memoria ocioso que usa la especulación se fue, así que las comprobaciones cuestan tanto como ahorran.
- **Nivel 3:** Con muestreo greedy, ¿cómo decide la comprobación en cada posición? Esperado: una predicción se conserva solo si iguala al top token del modelo objetivo ahí; la primera discrepancia se reemplaza con el token del modelo objetivo y el resto se descartan.
- **Nivel 4:** ¿Por qué una pasada de verificación nunca puede fijar más tokens que la longitud del modelo proponente más uno? Esperado: el modelo objetivo computa una distribución en cada posición del modelo proponente y una pasado la última predicción, así que cuando todas las predicciones pasan el muestreador aun dibuja un token adicional de esa última distribución; en un rechazo muestrea ahí un token correcto y se detiene.

## Respuestas incorrectas

- "La especulación cambia un poco la salida, así que intercambias algo de calidad por velocidad." Con muestreo greedy una predicción se conserva solo si iguala al top token del modelo objetivo, y con muestreo aleatorio la regla de rechazo mantiene la distribución de salida igual a la del modelo objetivo, así que la calidad no cambia, aunque una ejecución muestreada puede diferir de una ejecución sin especulación.
- "El draft es de donde viene la velocidad, así que un draft más rápido siempre ayuda." La ganancia viene del tiempo GPU ocioso en un lote pequeño; un modelo proponente rápido con baja aceptación agrega comprobaciones que cuestan cómputo, y con concurrencia 20 un reporte perdió una cuarta parte de su rendimiento.
- "Enciéndelo también para el stress test." Con lote de 1 un reporte más que duplicó su velocidad y con concurrencia 20 era más lento; la respuesta del mantenedor fue que la especulación es para lotes pequeños.

## Enseñado en

[How speculative decoding checks drafts](../../../manuals/vllm-101/sections/8-7-how-speculative-decoding-checks-drafts.md) y [la sección de speculative decoding de SGLang](../../../manuals/sglang-101/sections/4-4-speculative-decoding.md) explican la regla, [la sección de n-gram](../../../manuals/vllm-101/sections/4-2-use-n-gram-speculation-for-copy-heavy-work.md) mide el proponente gratis, y [la lección de EAGLE-3](../../../phases/17-infrastructure-and-production/05-eagle3-speculative-decoding/docs/en.md) da la aritmética de aceptación.