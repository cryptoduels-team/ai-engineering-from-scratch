---
id: request-id-at-prompt-start
title: A request ID that opens the prompt
card: scenarios
kind: incident
level: 2
roles: [inference-engineer, applied-ai-engineer, agentic-ai-engineer]
rounds: [debugging, ml-depth]
tags: [prefix-cache, prompt-layout, radix-cache, cached-tokens, ttft]
minutes: 15
lessons: [phases/17-infrastructure-and-production/06-sglang-radixattention]
manuals: [sglang-101#s-prefix-friendly-prompts, sglang-101#s-radixcache, vllm-101#s-make-repeated-prompts-hit-the-prefix-cache]
practice: []
cheatsheet: [sglang-serving]
related: [scenarios/prefix-cache-inflated-benchmark, inference-serving/prefix-cache-order]
updated: 2026-11-03
system:
  version: SGLang 0.5.22
  model: Qwen/Qwen3-8B
  hardware: una L4 con 24 GB de memoria, y un GB10 como segunda máquina
source:
  - manuals/sglang-101/capture/gpu/out-l4/cache-experiment.txt
  - manuals/sglang-101/capture/gpu/out-l4/server-default.log
  - manuals/sglang-101/capture/gpu/out-gb10/cache-experiment.txt
  - manuals/sglang-101/sections/3-4-prefix-friendly-prompts.md
---

## Situación

Un producto de agent envía cada solicitud a través de un relay. Para tracing, el relay pone una nueva primera línea en el system prompt, en la forma `Request id <hex>.`, con un valor nuevo en cada llamada. El system prompt mismo mide 2,999 tokens y nunca cambia. El equipo sirve `Qwen/Qwen3-8B` con SGLang en una L4, con `--enable-cache-report` encendido.

Los usuarios reportan que el primer token toma unos dos segundos en cada turno, incluso cuando repiten una pregunta. El equipo duplica la fracción de memoria, intenta una política de eviction diferente y enciende hierarchical caching. La espera no se mueve. El punto de acceso de métricas reporta un cache hit rate cerca de cero.

## Evidencia

- [cinco requests cuyo system prompt empieza con un request id](evidence/id-at-start.txt)
- [los mismos cinco requests con un system prompt estable](evidence/stable-prompt.txt)
- [el mismo request id movido al final del system prompt](evidence/id-at-end.txt)
- [el log del scheduler mientras las tres formas pasaron](evidence/scheduler-view.txt)
- [el summary del mismo experimento en una GB10 con un modelo más grande](evidence/second-machine.txt)

## Preguntas

1. El primer listado muestra cinco requests. ¿Qué te dice el conteo de tokens en caché sobre dónde se detuvo el match?
2. ¿Cómo matchea el árbol radix un prompt, y por qué nada después de la primera diferencia puede coincidir?
3. En el tercer listado el id viene al final del prompt. Predice el conteo de tokens en caché antes de leerlo, luego explica la diferencia.
4. ¿Qué tres lugares pueden confirmar un hit o un miss en un servidor en corrida, desde el más cercano a la solicitud hasta el más general?
5. El equipo ajustó los tiers de caché y la política de eviction primero. ¿Por qué ninguna de esas configuraciones ayudó, y en qué orden cambias prompts y flags del servidor?

## Recorrido

Lee el primer listado campo por campo. Cada solicitud envía unos 3,030 tokens de prompt y el servidor reporta `cached_tokens` de 3 o 6. El primer token toma 2,159.2 a 2,171.2 ms en cada ronda. Así que cada solicitud paga el prefill completo del system prompt, y los únicos tokens que la caché encontró son los pocos que vienen antes de los dígitos hex random.

El segundo listado es el control. La misma pregunta después de un system prompt estable reporta 2,998 tokens en caché de 2,999 desde la segunda ronda en adelante, y el primer token llega en 80.7 a 85.1 ms. La primera ronda muestra 3 tokens en caché y 2,143.9 ms, porque llenó la caché. Así que el servidor y el modelo pueden servir este prompt unas veinticinco veces más rápido cuando el prompt coincide.

El tercer listado mueve el mismo id random al final del system prompt. El conteo sube a 2,983 a 2,987 tokens en caché. El primer token toma 93.1 a 99.7 ms. Los tokens son casi los mismos en las tres formas. Solo su orden difiere. El árbol radix compara tokens desde el primero y se detiene en la primera diferencia. Nada después de una diferencia puede coincidir, porque los valores de attention de cada token posterior dependen de cada token anterior. Una caché que reusara los tokens posteriores devolvería respuestas erróneas.

El log del planificador muestra la misma historia desde el lado del servidor. Las rondas estables loggean `#cached-token: 2998` con un token nuevo. Luego cinco batches de prefill loggean unos 3,025 a 3,029 tokens nuevos con 3 o 6 en caché. Luego las rondas id-at-end loggean 45 a 50 tokens nuevos con 2,983 a 2,987 en caché. El último listado repite el experimento en una GB10 con un modelo mixture-of-experts. Los tiempos son diferentes, 632.2 ms contra 44.75 ms, y los conteos de tokens en caché son los mismos: 6 contra 2,998.

## Resolución

El relay puso un valor cambiante al inicio de la única parte del prompt que todo request comparte. Una edición lo arregló. Mueve el trace id fuera del system prompt y envíalo como metadata de la solicitud, o ponlo al final. En nuestra medición en la L4 el primer token mediano cayó de 2,161.4 ms con el id al inicio a 98.2 ms con el id al final, y el conteo mediano de tokens en caché subió de 6 a 2,986 de unos 3,030.

Prueba el fix desde tres lugares. Arranca el servidor con `--enable-cache-report` y lee `cached_tokens` en el bloque de usage de cada respuesta. Lee `#cached-token` en cada línea `Prefill batch` del log del planificador. Lee `sglang:cache_hit_rate` desde `/metrics`. En vLLM, lee `vllm:prefix_cache_hits_total` y `vllm:prefix_cache_queries_total`. Las configuraciones de caché que el equipo cambió primero no eran el problema, porque ninguna política de eviction ni tier de host puede encontrar coincidencias entre tokens que difieren desde el inicio.

## Desvíos

- "Sube la fracción de memoria para que la cache contenga más." El pool no estaba lleno. Los misses venían del orden del prompt, así que un pool más grande contiene más blocks que nada coincide.
- "Enciende hierarchical caching." Un tier de host mantiene prefijos evicted, y nada fue evicted. El prefijo nunca coincidió en primera instancia.
- "El hit rate es bajo porque las preguntas difieren." La pregunta son unos 30 tokens al final de un prompt de 2,999 tokens. Una pregunta cambiante cuesta unos 30 tokens de prefill, no 2,999.
- "Hashea el system prompt y rutea por él." El routing importa cuando varios servidores parten el tráfico, pero este era un servidor, y el prompt difería en cada solicitud antes de que el routing pudiera ayudar.

## Generaliza

Trata el layout del prompt como parte del sistema de serving. Pon primero el contenido que nunca cambia, luego el contenido que cambia por sesión, y al final el contenido que cambia por solicitud. Mantén ids, timestamps, hashes y semillas randoms fuera del system prompt, y mantén las definiciones de herramientas y las claves JSON en un orden fijo. Antes de cambiar cualquier flag de caché, lee el conteo de tokens en caché en tus solicitudes reales. Un fix de prompt puede recuperar un hit rate que ninguna flag de servidor puede.

## Enseñado en

El manual de SGLang mide las tres formas de prompt en [la página de prefix-friendly prompts](../../../manuals/sglang-101/sections/3-4-prefix-friendly-prompts.md) y explica el árbol en [la página de RadixCache](../../../manuals/sglang-101/sections/3-3-radixcache.md), el manual de vLLM da la misma regla en [su página de prefix cache](../../../manuals/vllm-101/sections/3-2-make-repeated-prompts-hit-the-prefix-cache.md), y [la lección de RadixAttention](../../../phases/17-infrastructure-and-production/06-sglang-radixattention/docs/en.md) construye el mecanismo desde cero.