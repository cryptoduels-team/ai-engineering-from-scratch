---
id: goodput-sets-the-cap
title: Pick a concurrency cap when throughput keeps rising
card: inference-serving
kind: tradeoff
level: 3
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [system-design, ml-depth]
tags: [goodput, concurrency, tpot, latency-target, benchmark]
minutes: 12
lessons: [phases/17-infrastructure-and-production/08-inference-metrics-goodput]
manuals: [sglang-101#s-sglang-benchmark-serving]
practice: []
cheatsheet: [inference-load-testing]
related: [inference-serving/kv-pool-users-fit]
updated: 2026-11-03
---

Sirves un modelo de chat en una GPU. Un barrido de carga muestra un rendimiento de salida que aún sube con un tope de 64 solicitudes simultáneas, así que el equipo quiere fijar el tope en 64. El producto necesita el primer token en menos de un segundo y un flujo de texto estable después de él. ¿Qué tope eliges, y cómo lo defiendes?

## Respuesta corta

Fija el límite según el rendimiento útil y no según el rendimiento total. El rendimiento útil cuenta solo las solicitudes que cumplen cada objetivo de latencia, así que cae a cero mucho antes de que el rendimiento deje de subir. En el barrido del manual de SGLang, el rendimiento útil BF16 fue más alto con un tope de 4 y fue 0 desde un tope de 8. Usa la curva de rendimiento solo para explicar la elección.

## Respuesta completa

### Por qué el rendimiento esconde el punto de saturación

Un KV pool grande le permite al servidor admitir más solicitudes. En la GB10 del manual, el espacio de caché sostenía 234,600 tokens, así que el rendimiento BF16 aún subía con un tope de 64. Más solicitudes admitidas comparten cada paso de decodificación, así que cada una recibe menos tokens por segundo. El rendimiento mide al servidor. La latencia mide al usuario.

### Define primero el objetivo

El manual cuenta una solicitud como bueno cuando su primer token llega en menos de 1 s y su tiempo medio por token está bajo 100 ms. Escribe el objetivo antes del barrido. Un número de rendimiento útil sin su objetivo no significa nada.

### Lee el barrido

| Tope | Rendimiento útil BF16 | TPOT mediano BF16 | Rendimiento útil FP8 | TPOT mediano FP8 |
|---|---|---|---|---|
| 4 | 0.44 req/s | 71.01 ms | 0.80 req/s | 38.60 ms |
| 8 | 0 | 102.21 ms | 1.07 req/s | 54.96 ms |
| 16 | 0 | 154.24 ms | 1.10 req/s | 81.90 ms |
| 32 | 0 | 201.91 ms | 0 | 104.12 ms |

Con un tope de 8 la solicitud BF16 mediana ya toma más de 100 ms por token. El rendimiento en ese tope es de 74.11 tok/s y aún sube. FP8 sostiene el objetivo hasta un tope de 16. Así que la respuesta depende del build: unos 4 para BF16 y unos 16 para FP8 en esta máquina.

### Defiéndelo

- Corre tres semillas por punto y muestra la banda, para que un revisor pueda ver que las brechas son reales.
- Restablece la caché de prefijos antes de cada ejecución. Una caché caliente hace que el primer token parezca rápido.
- Un tope es un bucle cerrado. Los usuarios reales llegan a su propio reloj, así que corre también un barrido abierto con una tasa de solicitudes y comprueba el rendimiento útil ahí.

## Seguimientos

- **Nivel 2:** ¿Cuál es la diferencia entre rendimiento y rendimiento útil? Esperado: el rendimiento cuenta todos los tokens o solicitudes por segundo; el rendimiento útil cuenta solo las solicitudes que cumplieron cada objetivo de latencia.
- **Nivel 3:** ¿Por qué un tope en loop cerrado nunca puede mostrar una cola creciente? Esperado: cada cliente espera su respuesta antes de enviar la siguiente solicitud, así que el servidor nunca recibe más trabajo del que termina.
- **Nivel 3:** FP8 sostiene el objetivo con un tope de 16 y BF16 no. ¿Qué compruebas antes de cambiar el build? Esperado: la calidad de salida en tu propio eval, y el tamaño del KV pool, porque FP8 libera memoria para un espacio de caché más grande.
- **Nivel 4:** La GPU se calienta con carga alta. ¿Cómo cambia eso tu sweep? Esperado: registra el reloj de la GPU y el estado térmico con cada ejecución, y deja que la GPU se enfríe a una temperatura fija antes de cada ejecución.

## Respuestas incorrectas

- "Fija el tope donde el throughput haga pico." La curva de rendimiento no tuvo pico dentro del barrido, y cada solicitud BF16 falló el objetivo desde un tope de 8.
- "Usa solo el TTFT mediano." Una mediana puede esconder la mitad lenta de las solicitudes, y el tiempo por token puede fallar mientras el primer token es rápido.
- "Reporta el goodput de una sola corrida." Una sola corrida puede estar equivocada por razones que nunca ves, así que usa tres semillas y reporta el rango.

## Enseñado en

[La sección de benchmark de SGLang 101](../../../manuals/sglang-101/sections/5-1-sglang-benchmark-serving.md#el-goodput-encuentra-la-rodilla-que-esconde-el-rendimiento) mide el goodput contra el tope, y [la lección de métricas de inferencia](../../../phases/17-infrastructure-and-production/08-inference-metrics-goodput/) define cada métrica.