---
id: one-token-budget-per-step
title: One token budget instead of two phases
card: inference-serving
kind: concept
level: 2
roles: [inference-engineer]
rounds: [ml-depth, system-design]
tags: [continuous-batching, chunked-prefill, token-budget, scheduler]
minutes: 8
lessons: [phases/17-infrastructure-and-production/04-vllm-serving-internals]
manuals: [vllm-101#s-why-one-token-budget-replaces-a-prefill-phase, vllm-101#s-keep-long-prompts-from-stalling-short-ones]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

La mayoría de las explicaciones del continuous batching describen una fase de precarga y una fase de decodificación que se turnan en la GPU. Describe qué hace el planificador de vLLM en un paso en vez de eso. ¿De dónde sale el procesamiento del prompt por bloques en ese diseño, y dónde lees el valor que lo controla?

## Respuesta corta

Para cada solicitud, el planificador se pregunta: ¿cuántos tokens faltan por procesar? Cada paso tiene un presupuesto de tokens, fijado por `--max-num-batched-tokens`, y las solicitudes en corrida toman primero su siguiente token. Los prompts en espera llenan el resto del presupuesto, de modo que un prompt largo se parte en varios pasos, y el procesamiento del prompt por bloques no necesita ningún mecanismo extra.

## Respuesta completa

### Una pregunta para cada solicitud

Una solicitud nuevo necesita todos sus tokens de prompt. Una solicitud en corrida necesita un token, o más con speculative decoding. No existen una fase de precarga ni una fase de decodificación en el código, solo un conteo de tokens por computar.

### El orden dentro de un paso

1. Cada solicitud en corrida recibe los tokens que necesita, hasta el presupuesto.
2. Las solicitudes en espera se admiten mientras queden presupuesto y margen. `--max-num-seqs` topa las solicitudes en corrida.

Un prompt que no cabe en el resto del presupuesto recibe una parte ahora y el resto en pasos posteriores. Eso es el procesamiento del prompt por bloques, y está encendido por defecto porque el diseño del presupuesto no necesita nada más para soportarlo.

### El valor predeterminado depende de la memoria que lee vLLM

| Memoria de GPU que lee vLLM | Presupuesto, `vllm serve` | Presupuesto, clase `LLM` | `--max-num-seqs`, ambos |
|---|---|---|---|
| 160 GiB o más | 16,384 | 16,384 | 1,024 |
| 70 GiB o más, pero no una A100 | 8,192 | 16,384 | 1,024 |
| menos, o desconocida | 2,048 | 8,192 | 256 |

La máquina de memoria unificada del manual tiene 121.69 GiB que comparten la CPU y la GPU, y su log aun muestra 2,048, el valor para una GPU pequeña o desconocida. Lee el valor que usa tu servidor antes de cambiarlo. En 0.31.0 el registro no imprime el presupuesto bajo su propio nombre; busca `compile_ranges_endpoints` en la línea de config del motor, y el número más grande de esa lista es el presupuesto.

### Por qué decodificación va primero

Las solicitudes en corrida vienen primero para que un usuario que ya ve un flujo siga viéndolo. Un prompt nuevo espera por lo que queda. Un presupuesto más pequeño da un flujo más suave; uno más grande da un primer token más rápido para prompts largos. El valor predeterminado pequeño de 2,048 es una elección a favor del flujo.

### Por qué un solo presupuesto

Un presupuesto para cada tipo de trabajo mantiene simple al planificador. El prefix caching solo baja el conteo de tokens por computar. El speculative decoding solo sube el conteo para una solicitud en corrida. El mismo loop sirve a todos. El costo es que un número decide el balance entre el primer token y el flujo, y ningún valor único le calza a cada workload.

El planificador de juguete de la lección usa un fragmento fijo de 512 tokens. El motor real no tiene un tamaño de fragmento separado en 0.31.0: el fragmento es lo que queda del presupuesto en ese paso.

## Seguimientos

- **Nivel 2:** El prefix caching está encendido, y una solicitud con un prompt de 2,048 tokens encuentra 1,024 tokens en la caché. ¿Qué cuenta el planificador para él? Esperado: 1,024 tokens por computar; la caché solo baja el conteo, y el mismo loop sirve la solicitud.
- **Nivel 3:** Un servidor con 121.69 GiB de memoria unificada registra un presupuesto de 2,048. ¿Por qué no 8,192? Esperado: el valor predeterminado viene de la memoria que lee vLLM, y la máquina unificada lee como pequeña o desconocida, así que recibe el valor pequeño; lee compile_ranges_endpoints antes de cambiarlo.
- **Nivel 4:** El speculative decoding está encendido con tres tokens de propuesta. ¿Cómo cambia la regla del presupuesto? Esperado: no cambia; una solicitud en corrida ahora necesita más de un token por paso, así que su conteo sube, y el presupuesto se gasta en el mismo orden.

## Respuestas incorrectas

- "El chunked prefill es un flag que enciendes." Sale del presupuesto: un prompt que no cabe en el resto del presupuesto recibe una parte ahora y el resto después, así que está encendido por defecto y no tiene un mecanismo separado.
- "Los prompts nuevos van primero para que el primer token llegue rápido." Las solicitudes en corrida toman sus tokens primero para que un usuario que ve un flujo siga viéndolo; un prompt nuevo espera el presupuesto que queda.
- "El presupuesto es 2,048 en cada GPU." Depende de la memoria que lee vLLM: 2,048 por debajo de 70 GiB, 8,192 en 70 GiB o más, y 16,384 en 160 GiB o más, y la clase LLM offline usa valores más grandes.

## Enseñado en

[Why one token budget replaces a prefill phase](../../../manuals/vllm-101/sections/8-2-why-one-token-budget-replaces-a-prefill-phase.md) y [la sección de prompts largos](../../../manuals/vllm-101/sections/3-3-keep-long-prompts-from-stalling-short-ones.md) dan la regla y los defaults, y [la lección de internos del engine de servicio](../../../phases/17-infrastructure-and-production/04-vllm-serving-internals/docs/en.md) tiene el scheduler de juguete.