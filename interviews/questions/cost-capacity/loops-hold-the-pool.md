---
id: loops-hold-the-pool
title: A few endless answers fill the pool for everyone
card: cost-capacity
kind: debug
level: 3
roles: [inference-engineer, applied-ai-engineer]
rounds: [debugging, ml-depth]
tags: [kv-pool, output-cap, graceful-shutdown, capacity]
minutes: 12
lessons: []
manuals: [sglang-101#s-operating-sglang, vllm-101#s-watch-vllm-in-production]
practice: []
cheatsheet: [sglang-serving, serving-engines-compared]
related: [cost-capacity/size-the-pool-from-peak, cost-capacity/autoscale-on-the-right-signal]
updated: 2026-11-03
---

Un servidor self-hosted muestra su pool de KV casi lleno durante horas mientras la tasa de solicitudes es normal. Unas cuantas requests han estado generando por muchos minutos cada una, y los usuarios detrás de las otras requests esperan. ¿Qué está pasando, y qué cambias esta noche y mañana?

## Respuesta corta

Un puñado de solicitudes está en un bucle de generación. Cada token de una solicitud en ejecución se queda en el pool hasta que la solicitud termina, así que una solicitud que nunca para crece hasta apretar a las demás. Esta noche, pon un tope a la longitud de salida para que toda request termine, y agrega una penalización de presencia para los workloads que loopean. Mañana, fija el período de gracia del shutdown desde el nuevo tope, porque una solicitud que corre hasta el tope decide cuánto tarda un reinicio graceful.

## Respuesta completa

### El mecanismo

El pool sostiene las claves y values de cada token de cada solicitud en ejecución. Una solicitud en un bucle sigue generando, así que sigue tomando slots hasta que alcanza el límite de salida o la longitud de contexto. Sin tope, una solicitud que loopea puede sostener una gran porción del pool durante todo el contexto, y las solicitudes nuevas esperan o las en ejecución son retractadas.

### Un reporte de producción con la misma forma

El manual de SGLang resume un servicio académico que sirvió cien mil millones de tokens y chocó con loops de modelo que sostuvieron KV cache. Su tráfico venía de herramientas de coding agénticas, con un prompt mediano de 2,179 tokens y un percentil 95 de 99,746 tokens. Su corrección fue operacional, no un kernel: un tope de salida de 32K tokens y una penalización de presencia para los workloads que loopean. El consejo del manual es leer un reporte así por su orden de correcciones, y ese servicio puso el tope de salida antes de ajustar nada más.

### Lee las métricas

La tabla de alertas del manual de vLLM tiene el patrón: uso de caché por encima de 0.95 por más de un minuto, requests en espera por encima de cero, y una tasa de preemption por encima de cero. Su regla de pairing nombra la causa: preemptions con respuestas largas significan que las solicitudes en ejecución crecen hasta que se agota el pool. Las correcciones que lista son menor concurrencia o una KV cache FP8, y el tope de salida es lo que convierte las respuestas largas en acotadas.

### Por qué el tope viene antes que el período de gracia

Un shutdown graceful drena las solicitudes en ejecución antes de detenerse. El período de gracia tiene que durar más que la solicitud más larga, y la solicitud más larga es la que corre hasta el tope. La aritmética del manual de SGLang: una respuesta de 32K tokens a 30 tokens por segundo necesita más de 18 minutos. Pon el tope de salida primero, luego fija el período de gracia de terminación desde el tope, o un drain puede nunca terminar a tiempo y un rolling update mata requests a media respuesta.

### Mañana

- Encuentra los bucles: requests que terminaron con la razón de longitud en el tope, agrupadas por tenant y template de prompt.
- Fija topes de salida por tenant con los que el producto haya acordado.
- Si las respuestas largas resultan ser sesiones de agent reales, crece el pool con una KV cache FP8 o más memoria, y baja el tope de concurrencia.
- Alerta sobre el par: uso de caché cerca de uno con una tasa de solicitudes normal.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué una solicitud que loopea daña a otros usuarios y no solo a sí misma? Esperado: el pool es compartido. Una solicitud que nunca termina conserva sus slots, así que las solicitudes nuevas esperan o las en ejecución son retractadas.
- **Nivel 3:** ¿Cómo encuentras las solicitudes que loopean a posteriori? Esperado: requests que terminaron con la razón de longitud en el tope, agrupadas por tenant y template de prompt.
- **Nivel 4:** ¿Por qué el tope de longitud de salida viene primero, antes de elegir cuánto puede tardar un drain? Esperado: el período de gracia debe durar más que la solicitud más larga, y la solicitud más larga corre hasta el tope. La aritmética del manual da más de 18 minutos para 32K tokens a 30 tokens por segundo.
- **Nivel 4:** Las respuestas largas son sesiones de agent legítimas. ¿Y entonces? Esperado: crece el pool con una KV cache FP8 o más memoria, baja el tope de concurrencia, y mantén un tope de salida con el que el producto haya acordado.

## Respuestas equivocadas

- "Reinicia el servidor para limpiar el pool." Toda request en ejecución falla, y los bucles vuelven con el siguiente prompt.
- "Sube la fracción de memoria." Un pool más grande retrasa el síntoma. Una solicitud sin tope llena cualquier pool.
- "Baja la temperature para detener los loops." Los ajustes de muestreo cambian las probabilidades de un bucle. Solo un tope garantiza que una solicitud termine.

## Enseñado en

La [sección de operación de SGLang 101](../../../manuals/sglang-101/sections/7-1-operating-sglang.md) reporta el tope de salida y la aritmética del período de gracia, y la [sección de observación en producción de vLLM 101](../../../manuals/vllm-101/sections/5-2-watch-vllm-in-production.md) empareja el counter de preemptions con la longitud de las respuestas.