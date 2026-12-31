---
id: goodput-not-a-slogan
title: Why 255 tokens per second is a slogan
card: inference-serving
kind: concept
level: 1
roles: [inference-engineer, applied-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [screen, ml-breadth]
tags: [goodput, throughput, p99, ttft, tpot]
minutes: 6
lessons: [phases/17-infrastructure-and-production/08-inference-metrics-goodput]
manuals: [sglang-101#s-sglang-benchmark-serving, vllm-101#s-benchmark-your-server-in-15-minutes]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Un compañero publica en el canal del equipo que el servidor hace 255 tokens por segundo. ¿Eso es un resultado? ¿Qué pedirías, y qué número único te dice dónde parar de agregar usuarios?

## Respuesta corta

Es un eslogan, no un resultado, porque un número de rendimiento sin la latencia que vino con él no describe nada que sienta un usuario. Pide la concurrencia, el primer token mediano y P99 y el tiempo por token en esa concurrencia, el cliente y la temperatura, y el reloj. El rendimiento útil es el número que fija el límite: las solicitudes por segundo, o la proporción de solicitudes, que cumplieron cada objetivo de latencia a la vez, y en la GB10 del manual el rendimiento útil del servidor BF16 fue más alto con un tope de 4 mientras su rendimiento seguía subiendo hasta un tope de 64.

## Respuesta completa

### El mismo servidor, dos cargas

El 255 vino de la captura del propio manual. El mismo servidor dio ese rendimiento con un tiempo mediano al primer token de 0.8 s en una carga y 3.9 s en otra:

| Tope | Salida tok/s | TTFT mediano | P99 TTFT | TPOT mediano |
|---|---|---|---|---|
| 1 | 175.15 | 162.98 ms | 270.18 ms | 4.38 ms |
| 8 | 255.63 | 785.79 ms | 2180.87 ms | 22.52 ms |
| 32 | 252.74 | 3917.54 ms | 8262.86 ms | 93.61 ms |

De un tope de 8 a 32 el rendimiento cayó cerca de 1 por ciento, el primer token mediano se volvió 5 veces más lento, y el tiempo mediano por token se volvió 4.2 veces más lento. Al servidor no le quedaba cómputo ocioso que dar; los nuevos usuarios solo esperaron una porción de los mismos pasos.

### Rendimiento útil

El rendimiento útil es la proporción de solicitudes, o la tasa de solicitudes por segundo, que cumplieron cada cota de latencia al mismo tiempo: el primer token bajo un límite, el tiempo por token bajo un límite, y el tiempo end-to-end bajo un límite. Una solicitud que falla cualquiera de ellas no es bueno. La regla de la lección: rendimiento alto con 60 por ciento de rendimiento útil es fracaso, y rendimiento más bajo con 99 por ciento de rendimiento útil es el objetivo.

El objetivo del manual era un primer token bajo 1 s y un tiempo medio por token bajo 100 ms. En la GB10 con Qwen3-30B-A3B:

| Tope | Rendimiento útil BF16 | TPOT mediano BF16 | Rendimiento útil FP8 | TPOT mediano FP8 |
|---|---|---|---|---|
| 4 | 0.44 req/s | 71.01 ms | 0.80 req/s | 38.60 ms |
| 8 | 0, hasta 0.04 en una semilla | 102.21 ms | 1.07 req/s | 54.96 ms |
| 16 | 0 | 154.24 ms | 1.10 req/s | 81.90 ms |
| 32 | 0 | 201.91 ms | 0 | 104.12 ms |

El rendimiento útil BF16 fue más alto con un tope de 4. Con un tope de 8 la solicitud mediana tomó más de 100 ms por token, así que al menos la mitad de las solicitudes falló el objetivo, y el rendimiento útil fue 0, hasta 0.04 en una semilla, mientras el rendimiento en ese tope era de 74.11 tokens por segundo y aún subía. FP8 sostuvo el objetivo hasta un tope de 16. Escoge el tope desde el rendimiento útil en tu propio objetivo, y usa la curva de rendimiento solo para explicarlo.

### Por qué la media es la estadística equivocada

La lección da la forma: un lote de decodificación con un vecino de precarga largo puede enviar la mayoría de los tokens cerca de 7 ms por token y unos cuantos cerca de 60 ms, así que la media lee 9 ms mientras el P99 lee 65 ms, y los usuarios golpean el P99 con regularidad. Reporta la mediana, el P90 y el P99 juntos. Las herramientas además discrepan en la definición: para una solicitud con un primer token de 500 ms y 100 tokens de salida en 700 ms de decodificación, una herramienta que excluye el primer token reporta 7.07 ms por token y una que lo incluye reporta 12.00 ms. Declara la herramienta y la definición con cada número.

### Dónde está el punto de saturación, y quién la aplica

Un bucle cerrado nunca se queda atrás, porque cada cliente espera su respuesta antes de enviar la siguiente solicitud. Una tasa de llegada fija no espera. Bajo una tasa fija el servidor BF16 de la GB10 ya tenía un tiempo mediano por token de 177.5 ms a 0.5 solicitudes por segundo y cumplió el objetivo solo para 0.07 solicitudes por segundo, mientras FP8 cumplió el objetivo para cada solicitud hasta 1 por segundo y cayó a 0.17 a 2. Aplica el punto de saturación fuera del motor, en el cliente o el gateway, porque el límite de admisión propio del motor viene de la memoria y estaba en 4096 solicitudes en corrida en ese servidor, muy por encima de el punto de saturación.

### El piso detrás de un número

La lección muestra de dónde viene el tiempo por token en una L4: un paso de decodificación lee 16.41 GB de pesos, lo cual toma al menos 54.7 ms a 300 GB/s, y el paso medido tomó 60.16 ms. Un objetivo de 100 ms por token deja poco margen en esa tarjeta para un modelo 8B en BF16, y por eso el espacio de caché y la precisión importan antes que el planificador.

## Seguimientos

- **Nivel 1:** ¿Qué números van junto a una cifra de rendimiento? Esperado: la concurrencia o la tasa de solicitudes, y la mediana y el P99 del primer token y del tiempo por token en ese punto, con el cliente, la temperatura y el reloj como contexto.
- **Nivel 2:** El rendimiento útil cayó a cero con un tope de 8 mientras el rendimiento aún subía. ¿Cómo pueden ser verdaderas ambas cosas? Esperado: el servidor escribió más tokens por segundo, pero la solicitud mediana tomó más de 100 ms por token, así que al menos la mitad de las solicitudes falló el objetivo y casi ninguna cumplió cada cota; el rendimiento cuenta tokens y el rendimiento útil cuenta solicitudes que llegaron a tiempo.
- **Nivel 3:** ¿Por qué no sirve la media para resumir el tiempo por token? Esperado: la distribución tiene una cola derecha larga; un lote con un vecino de precarga largo puede enviar la mayoría de los tokens cerca de 7 ms y unos cuantos cerca de 60, así que la media lee 9 ms mientras el P99 lee 65, y los usuarios golpean el P99 con regularidad.
- **Nivel 4:** Dos herramientas reportan diferente tiempo por token para la misma corrida. ¿Por qué, y qué haces? Esperado: una excluye el primer token del cálculo inter-token y la otra lo incluye, 7.07 contra 12.00 ms en el ejemplo de la lección; declara la herramienta y la definición con cada número, y mantén una herramienta para cada ejecución que compares.

## Respuestas incorrectas

- "255 tokens por segundo es la capacidad del servidor." El mismo servidor dio ese rendimiento con un tiempo mediano al primer token de 0.8 s en una carga y 3.9 s en otra; el número sin su latencia no es un resultado.
- "Agrega usuarios hasta que el rendimiento deje de subir, luego para." En la GB10 el rendimiento BF16 seguía subiendo hasta un tope de 64 mientras el rendimiento útil era 0 o cercano a eso desde un tope de 8; el objetivo de latencia, no la curva de rendimiento, fija el límite.
- "Reporta el tiempo medio por token." La distribución tiene sesgo a la derecha, así que una media de 9 ms puede esconder un P99 de 65; reporta la mediana, el P90 y el P99.
- "El límite de admisión propio del engine protege a los usuarios." El límite del motor viene de la memoria, que se agota mucho después de que la latencia es inaceptable; aplica el punto de saturación en el cliente o el gateway.

## Enseñado en

[La sección de benchmark de SGLang](../../../manuals/sglang-101/sections/5-1-sglang-benchmark-serving.md) y [Benchmark your server in 15 minutes](../../../manuals/vllm-101/sections/5-1-benchmark-your-server-in-15-minutes.md) miden la rodilla, y [la lección de métricas de inferencia](../../../phases/17-infrastructure-and-production/08-inference-metrics-goodput/docs/en.md) define el goodput.