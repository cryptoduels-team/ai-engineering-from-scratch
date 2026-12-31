---
id: split-or-copy-on-two-cards
title: Split the model or copy it across two cards
card: gpu-memory-quantization
kind: design
level: 3
roles: [inference-engineer]
rounds: [system-design, design-review]
tags: [tensor-parallel, pipeline-parallel, data-parallel, pcie, kv-pool]
minutes: 10
lessons: []
manuals: [vllm-101#s-choose-tensor-pipeline-or-data-parallelism, sglang-101#s-tp-size-dp-size-and-attn-dp-size]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Tienes dos tarjetas L4 en un mismo host, unidas solo por PCIe, y un modelo de 8B que cabe en una tarjeta con un pool de KV demasiado pequeño para tus usuarios. ¿Divides el modelo entre las dos tarjetas o corres dos copias? Piensa primero en memoria, luego en comunicación.

## Respuesta corta

El paralelismo de tensor divide los pesos y la caché de KV entre las dos tarjetas, así que cada tarjeta guarda la mitad de los pesos y gana varias veces más espacio para cache, y ese es el layout que hace crecer el pool por solicitud; el paralelismo de datos guarda una copia completa de los pesos en cada tarjeta y duplica los usuarios solo si el pool de cada copia ya los cabe. Sobre PCIe, el paralelismo de tensor paga un collective tras cada capa y puede costar más de lo que el split ahorra, así que la documentación sugiere paralelismo de pipeline en una máquina así, que manda datos solo en los límites de etapa. Ninguno de los manuales midió ningún layout sobre sus dos L4, así que yo mediría tensor contra pipeline contra dos copias sobre la carga de trabajo real, y daría GPUs enteras a cualquier split, porque un grupo de tensor dimensiona cada rank desde la tarjeta más pequeña.

## Respuesta completa

### Qué le hace cada layout a la memoria

| Layout | Pesos por GPU | Cache de KV por GPU | Qué crece |
|---|---|---|---|
| Tensor | una porción de cada capa | una porción de la caché de cada capa | el pool por solicitud, varias veces cuando los pesos llenan la mayor parte de una GPU |
| Pipeline | las capas de su etapa | la caché de esas capas | el pool por solicitud, y acepta un conteo de GPUs impar |
| Data | una copia completa | su propio pool completo | el número de usuarios, solo si el pool de una copia ya los cabe |

Una excepción: un modelo con multi-head latent attention guarda el latent completo en cada rank de paralelismo de tensor, así que el split de tensor no hace crecer su cache. Para un modelo grouped-query como Qwen3-8B sí lo hace.

### El árbol de decisión

| Pregunta | Si sí | Si no |
|---|---|---|
| ¿El modelo cabe en una GPU, con espacio para la KV cache que necesitas? | Paralelismo de datos, una copia por GPU. | Divide el modelo. |
| ¿El modelo dividido cabe dentro de una máquina? | Mantén el split dentro de la máquina. | Paralelismo de pipeline entre máquinas. |
| ¿Las GPUs tienen NVLink, y el conteo de GPUs divide el modelo de forma pareja? | Paralelismo de tensor. | Paralelismo de pipeline dentro de la máquina. |

Tu caso responde la primera pregunta con no, porque el espacio para la caché es el problema. La tercera pregunta también responde con no, porque PCIe no es un enlace rápido. El árbol cae en paralelismo de pipeline dentro de la máquina, y el manual te pide medirlo contra paralelismo de tensor antes de elegir, porque no corrió ninguno de los dos sobre su par.

### Lo que cuesta el enlace

El paralelismo de tensor manda datos tras cada capa, así que necesita un enlace rápido. En GPUs unidas solo por PCIe, como dos L4 en un mismo host, ese tráfico puede costar más de lo que el split ahorra. El paralelismo de pipeline manda datos una vez por límite de etapa. El paralelismo de datos no manda nada entre copias.

### La comprobación de balance

Antes de que SGLang cargue pesos para un grupo de tensor, cada rank mide su memoria libre y el grupo guarda el valor más pequeño. Si ese valor está por debajo del 90 por ciento de la memoria libre local, el servidor se detiene, y ningún flag apaga la comprobación. En el par del manual la segunda tarjeta corría dos pods de otro equipo y tenía 18.28 GB libres contra los 19.53 GB que la comprobación exigía, así que el split de tensor se negó a arrancar. Cada rank guarda la misma proporción de pesos y el mismo pool, así que la tarjeta más pequeña fija el tamaño para todos. El par de paralelismo de datos no tenía tal comprobación, arrancó con pools de 24,094 y 2,925 tokens, y sirvió menos que una tarjeta sola en cada carga. Dale GPUs enteras a cualquier split.

### Los procesos

Con paralelismo de datos vLLM arranca un engine core por copia y un coordinador; con paralelismo de tensor un worker por GPU bajo un engine core. En SGLang el world size es el tamaño de tensor por el tamaño de pipeline, y las copias de paralelismo de datos reciben un controlador que manda requests en round robin por defecto.

## Seguimientos

- **Nivel 3:** El modelo cabe en una tarjeta. ¿Por qué el árbol de decisión podría decir igualmente dividir? Esperado: la primera pregunta pregunta si cabe con espacio para la KV cache que necesitas; con un pool que no puede sostener a tus usuarios la respuesta es no, así que el árbol pasa a un split, y el paralelismo de tensor o de pipeline es lo que hace crecer el pool por solicitud.
- **Nivel 3:** ¿Por qué el split de tensor necesita GPUs enteras en una máquina compartida? Esperado: cada rank guarda la misma proporción de pesos y el mismo pool, así que la tarjeta más pequeña fija el tamaño para todos; SGLang mide la memoria libre en cada rank y se detiene cuando una tiene menos del 90 por ciento de la memoria libre local, 18.28 contra 19.53 GB en el caso del manual.
- **Nivel 4:** Sobre PCIe, ¿cómo decidirías entre paralelismo de tensor y de pipeline sin una medición de los manuales? Esperado: corre ambos sobre la carga de trabajo real y lee throughput con el P99 ITL y el primer token con clocks igualados; tensor paga un collective tras cada capa sobre el enlace lento y pipeline paga una vez por límite de etapa, así que el layout de pipeline puede ganar sobre un par PCIe, y la documentación lo sugiere allí.

## Respuestas incorrectas

- "Dos copias duplican todo." Cada copia guarda los pesos completos, así que el pool por copia es el mismo pool pequeño; dos copias duplican los usuarios solo si ese pool ya los cabe, y un par con pools desiguales sirvió menos que una tarjeta sola.
- "El paralelismo de tensor es la forma de poner en común memoria entre tarjetas." Pone en común los pesos y la caché, pero manda datos tras cada capa; sobre PCIe ese tráfico puede costar más de lo que el split ahorra, así que la documentación sugiere paralelismo de pipeline en una máquina así.
- "El split arranca siempre que el modelo quepa entre las dos tarjetas." El grupo de tensor se niega cuando un rank tiene menos del 90 por ciento de la memoria libre local, porque la tarjeta más pequeña fija el pool para todos los ranks; dale GPUs enteras al split.
- "El paralelismo de pipeline desperdicia una tarjeta porque las etapas se esperan entre sí." Manda datos solo en los límites de etapa y acepta un conteo de GPUs impar, y por eso la documentación lo sugiere para GPUs sin un enlace rápido; mídelo antes de descartarlo.

## Enseñado en

[Choose tensor, pipeline, or data parallelism](../../../manuals/vllm-101/sections/6-1-choose-tensor-pipeline-or-data-parallelism.md) y [la sección de paralelismo de SGLang](../../../manuals/sglang-101/sections/6-1-tp-size-dp-size-and-attn-dp-size.md) dan los layouts, la regla del enlace y la comprobación de balance.