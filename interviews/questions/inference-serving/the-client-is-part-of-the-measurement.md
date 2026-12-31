---
id: the-client-is-part-of-the-measurement
title: Two clients, two numbers, one server
card: inference-serving
kind: concept
level: 2
roles: [inference-engineer, ai-evaluation-reliability-engineer, applied-ai-engineer]
rounds: [screen, ml-breadth]
tags: [benchmark, client-bias, temperature, prompt-lengths, load-testing]
minutes: 8
lessons: [phases/17-infrastructure-and-production/22-load-testing-llm-apis]
manuals: [vllm-101#s-benchmark-your-server-in-15-minutes, sglang-101#s-sglang-benchmark-serving]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Dos ingenieros hacen benchmark del mismo servidor el mismo día y reportan números que difieren unos cuantos por ciento. Ambos usaron clientes de evaluación de rendimiento estándar. Antes de mirar el servidor, ¿qué sobre los clientes podría explicar la brecha, y qué reglas pondrías para el equipo?

## Respuesta corta

El cliente es parte de la medición. En un servidor vLLM el cliente de SGLang leyó un primer token mediano 3 a 10 por ciento más alto y un rendimiento de salida 2 a 8 por ciento más bajo que el cliente de vLLM, los dos clientes enviaron prompts aleatorios diferentes, y la temperatura 0.7 subió el tiempo por token 10 a 13 por ciento con un usuario contra la temperatura 0. Las reglas: un cliente, una temperatura, una distribución de largos de prompt con la proporción del rango declarada, un flush y una semilla nueva por corrida, el reloj registrado, y todo eso escrito junto a cada número.

## Respuesta completa

### Tres clientes en un servidor

El manual corrió el cliente de SGLang, `vllm bench serve` y su versión Rust contra un servidor vLLM con Qwen/Qwen3-0.6B, con un reinicio de caché antes de cada ejecución y los clientes alternados en dos rondas. Tokens de salida por segundo a 64 usuarios:

| Temperatura | Cliente SGLang | vllm bench | vllm bench, Rust |
|---|---|---|---|
| 0 | 359, 348 | 379, 377 | 371, 365 |
| 0.7 | 331, 343 | 360, 363 | 356, 353 |

Los dos clientes de vLLM coincidieron dentro del ruido a 1, 16 y 64 usuarios. El cliente de SGLang leyó un servidor más lento: un primer token mediano 3 a 10 por ciento más alto, y a 16 y 64 usuarios un rendimiento de salida 2 a 8 por ciento más bajo. Los dos clientes envían tokens de prompt diferentes desde sus datasets aleatorios, así que parte de una brecha pequeña puede venir de los prompts. La temperatura 0.7 subió el tiempo mediano por token sobre la temperatura 0 en 10 a 13 por ciento con un usuario y 3 a 6 por ciento a 16 y 64 usuarios.

### Cuatro valores predeterminados que cambian el resultado

El cliente de SGLang hace elecciones antes de medir nada:

| Setting | Default | Qué le hace al resultado |
|---|---|---|
| `--random-range-ratio` | 0.0 | cada longitud se dibuja de 1 hasta la longitud que pediste, de modo que el prompt promedio es cerca de la mitad de ella |
| `ignore_eos` | encendido | cada solicitud genera exactamente la longitud de salida que pediste |
| `--request-rate` | inf | todas las solicitudes se envían en el tiempo 0, y solo el tope de concurrencia las contiene |
| `--warmup-requests` | 1 | una solicitud corre antes de que arranque el cronómetro |

La primera fila es la trampa. Con la proporción por defecto, una longitud de entrada de 512 da un prompt promedio cerca de 256 tokens, y el reporte dice 512. Pasa 1.0 o escribe la distribución de longitudes junto al resultado. Con 1.0, 32 prompts de 512 tokens dan un total de entrada de 16384 en el reporte.

### Las longitudes fijas forman olas

Con la proporción en 1.0 cada solicitud tiene la misma longitud, de modo que las solicitudes que arrancan juntas terminan juntas y sus reemplazos llegan juntos. A 16 usuarios en la L4, las longitudes fijas dieron un tiempo mediano al primer token de 1,996 ms y un P99 ITL de 82 ms; las longitudes mixtas dieron 291 ms y 300 ms. Los dos settings miden dos servidores diferentes. Las longitudes fijas miden ráfagas, con un primer token lento y tokens suaves. Las longitudes mixtas miden tráfico estable, con un primer token rápido y pausas en el flujo. Mantén 1.0 para comparar dos builds, y corre tu mezcla real de longitudes antes de fijar un objetivo de latencia.

### La cola del propio cliente

El cliente de SGLang envía cada solicitud desde un proceso Python. Un estudio de 2026 encontró que tal cliente agrega su propia cola a tasas de solicitudes altas y luego reporta un primer token y un tiempo por token más altos de lo que el servidor dio. Antes de confiar en un número a una tasa alta, compara un proceso de cliente con dos procesos que cada uno envíe la mitad de la tasa. La lección nombra la misma trampa para un load tester general: la tokenización bajo el lock del intérprete en el cliente infla la latencia entre tokens reportada, y un prompt enviado en un bucle acierta en la caché de prefijos en casi cada solicitud y infla el rendimiento.

### Scripts hechos a mano

Un reporte midió 13 tokens por segundo para un modelo grande en ocho GPUs contra 60 desde una API hospedada. El script contaba palabras partidas por espacios e incluía el tiempo del primer token en la tasa. Una palabra no es un token, y el TTFT no es tiempo de decodificación. Usa el cliente de evaluación de rendimiento, que cuenta tokens y mantiene el TTFT y el TPOT aparte.

### Las reglas

1. Un cliente, una versión, nombrada en cada resultado.
2. Una temperatura, nombrada en cada resultado.
3. `--random-range-ratio 1.0`, o la distribución de longitudes escrita.
4. Un flush y una semilla nueva antes de cada ejecución, y los tokens almacenados en caché registrados.
5. El reloj de la GPU registrado y las ejecuciones calientes apartadas.
6. Rendimiento reportado solo junto con el TTFT y el TPOT medianos y P99 en el mismo tope.

## Seguimientos

- **Nivel 2:** ¿Por qué la proporción de rango por defecto describe la mitad del trabajo? Esperado: cada longitud se dibuja de 1 hasta la longitud pedida, de modo que el prompt promedio es cerca de la mitad de ella; con 1.0 cada prompt tiene la longitud completa y el total de tokens de entrada en el reporte lo confirma.
- **Nivel 3:** Las longitudes fijas dieron un primer token tardío y un flujo estable, las longitudes mixtas lo contrario. ¿Cuál usas? Esperado: longitudes fijas para comparar dos builds, porque se repiten exactamente; tu mezcla real de longitudes antes de fijar un objetivo de latencia, porque las dos formas miden dos servidores diferentes.
- **Nivel 3:** Un bucle de timing hecho a mano de un compañero lee 13 tokens por segundo donde una API hospedada lee 60. ¿Qué está mal con el bucle? Esperado: contaba palabras partidas por espacios e incluía el tiempo del primer token en la tasa; una palabra no es un token y el TTFT no es tiempo de decodificación, así que usa el cliente de evaluación de rendimiento.
- **Nivel 4:** A 16 solicitudes por segundo el cliente reporta un primer token que no crees. ¿Cómo compruebas el cliente mismo? Esperado: un cliente de un solo proceso agrega su propia cola a tasas altas; corre dos procesos de cliente que cada uno envíe la mitad de la tasa y compara, y registra el uso de CPU del cliente.

## Respuestas incorrectas

- "Ambos son clientes estándar, así que los números son comparables." En un servidor el cliente de SGLang leyó tiempos de primer token 3 a 10 por ciento más altos y rendimiento 2 a 8 por ciento más bajo que el cliente de vLLM; una brecha de unos cuantos por ciento puede venir solo del cliente.
- "La temperatura no cambia la velocidad." La temperatura 0.7 subió el tiempo mediano por token 10 a 13 por ciento con un usuario y 3 a 6 por ciento a 16 y 64 usuarios sobre la temperatura 0.
- "Fija la longitud de entrada en 512 y los prompts son de 512 tokens." Con la proporción de rango por defecto de 0.0 el prompt promedio es de unos 256 tokens; pasa 1.0 o declara la distribución.
- "Un load tester que maneja HTTP maneja tráfico de modelo." Una herramienta genérica envía un prompt en un bucle, lo cual acierta en la caché de prefijos casi siempre, y no lee las brechas de tokens de un flujo; usa un cliente que muestree largos de prompt y cuente tokens.

## Enseñado en

[Benchmark your server in 15 minutes](../../../manuals/vllm-101/sections/5-1-benchmark-your-server-in-15-minutes.md) y [la sección de benchmark de SGLang](../../../manuals/sglang-101/sections/5-1-sglang-benchmark-serving.md) comparan los clientes, y [la lección de load testing](../../../phases/17-infrastructure-and-production/22-load-testing-llm-apis/docs/en.md) nombra las dos trampas del cliente.