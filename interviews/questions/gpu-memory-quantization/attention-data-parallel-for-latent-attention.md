---
id: attention-data-parallel-for-latent-attention
title: Eight copies of the same KV cache
card: gpu-memory-quantization
kind: concept
level: 4
roles: [inference-engineer]
rounds: [ml-depth, system-design]
tags: [attention-data-parallel, mla, tensor-parallel, kv-cache, moe]
minutes: 10
lessons: []
manuals: [sglang-101#s-tp-size-dp-size-and-attn-dp-size, sglang-101#s-kv-bytes-per-token-and-the-kv-pool]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Un compañero sirve un modelo que usa latent attention (MLA) en ocho GPUs con `--tp-size 8` y pregunta por qué el servidor sostiene tan pocos tokens de KV con 640 GB de memoria. Explica cómo un split tensor-parallel trata esa cache, qué cambia el modo de grupos de attention, y qué cambia sin tener un flag propio.

## Respuesta corta

Latent attention guarda un latent comprimido por token y capa, unos 68.6 KiB para el modelo de 61 capas, y el paralelismo de tensor no puede dividir una head entre GPUs, así que cada uno de los 8 ranks guarda la caché completa de cada token: ocho copias y no más tokens. Attention data parallelism ejecuta las capas de attention en paralelo de datos dentro del grupo de tensor, con cada grupo tiene su propio scheduler, sus solicitudes y su KV cache, mientras las capas de expertos siguen divididas entre todas las GPUs, así que la capacidad de KV crece con el número de grupos; `--attn-dp-size 8` con `--tp-size 8` es el layout para estos modelos. También divide el tamaño del chunked prefill entre el conteo de grupos y multiplica la conservatividad del schedule por 0.3, así que un chunk afinado en una GPU se vuelve más pequeño y la admisión se vuelve más audaz.

## Respuesta completa

### Un mundo, muchas formas de dividirlo

El mundo del modelo es el conjunto de GPUs que sostienen una copia del modelo, y SGLang lo construye con solo dos números: el world size debe ser igual a `--tp-size` por `--pp-size`. Attention data parallelism, expert parallelism y context parallelism no agregan GPUs. Reagrupan de otra forma las GPUs del grupo de tensor para distintas capas. Cada uno de estos flags vale 1 por defecto.

### Dos significados de data parallel

El paralelismo de datos con `--dp-size` significa varias copias completas del modelo, cada una con sus solicitudes y su KV cache, detrás de un controlador que manda cada solicitud a una copia, round robin por defecto. Attention data parallelism con `--attn-dp-size` significa que dentro de un solo grupo de tensor las capas de attention corren en paralelo de datos mientras las capas feed-forward o de expertos siguen divididas entre todas las GPUs; `--attn-dp-size 4` con `--tp-size 8` da cuatro grupos de attention de dos GPUs cada uno.

Antes de v0.5.22 un flag cargaba con ambos significados: `--dp-size` contaba copias salvo que estuviera `--enable-dp-attention`, cuando contaba grupos de attention. El cambio fusionado el 2026-09-30 dio la razón en una frase: el flag significaba dos cosas distintas y todo lector tenía que mirar ambos flags para saber cuál. En la versión fijada `--dp-size 8 --enable-dp-attention` se reescribe a `--attn-dp-size 8 --dp-size 1` con un aviso de deprecación, `--dp-size 2 --attn-dp-size 4` lanza un error porque copias combinadas con grupos de attention no están soportadas, y un comentario de código dice quitar el flag viejo después del 2026-12-31. Muchas recetas en la web aún usan la escritura vieja.

### Por qué attention tiene su propio modo

Latent attention guarda un latent comprimido por token y capa, en efecto una KV head. El paralelismo de tensor no puede dividir una head entre GPUs, así que con `--tp-size 8` cada GPU guarda la latent cache completa de cada token, y ocho GPUs sostienen ocho copias. Con attention data parallelism cada grupo guarda solo sus propias requests, así que la capacidad de KV crece con los grupos. El equipo que agregó el modo reportó hasta 1.9 veces más throughput de decode para estos modelos, que es su afirmación. Para un modelo denso con grouped-query attention la razón no aplica: tiene varias KV heads, y el paralelismo de tensor divide su cache sin copias mientras el tamaño de tensor sea a lo más el número de KV heads. Por encima de ese conteo, cada KV head se copia a más de un rank.

### Dos efectos secundarios

Encender attention data parallelism cambia otras dos configuraciones. El tamaño del chunked prefill se divide entre el conteo de grupos, así que un fragmento de 8192 afinado en una GPU pasa a 1024 con ocho grupos, y el registro muestra el valor viejo y el nuevo; los prompts largos entonces toman más pasos de planificador. La conservatividad del schedule se multiplica por 0.3, así que el planificador admite requests nuevas con una reserva menor para sus tokens futuros.

### Puntos de datos de campo

Un equipo estudiantil que afinaba un modelo de latent attention para una competencia obtuvo unos 5.9k tokens por segundo offline con paralelismo de tensor de 16 vías simple, y 17,417 tokens por segundo con un layout de tensor 4, data 4, pipeline 2 y attention data parallelism encendido en un nodo; léelo como un punto de datos, porque su explicación de la memory fraction es incorrecta. Un despliegue en producción de la misma familia de modelos corre decode en dos nodos con 16 grupos de attention y expert parallelism de 16 vías. Vigila `sglang:dp_attention_token_imbalance_ratio`, los tokens del grupo más ocupado sobre el promedio, donde 1.0 significa balanceado.

### La posición

Usa paralelismo de tensor para que el modelo quepa y nada más. Agrega capacidad con copias, dentro de un servidor o detrás de un gateway, con pools iguales. Fija el conteo de grupos de attention igual al tamaño de tensor para modelos expertos de latent attention, y déjalo en 1 para modelos densos de grouped-query.

## Seguimientos

- **Nivel 3:** ¿Por qué el mismo servidor con un modelo denso de grouped-query no necesita los grupos de attention? Esperado: ese modelo tiene varias KV heads, así que el paralelismo de tensor divide la caché entre ranks sin copias, siempre que haya al menos tantas KV heads como ranks; el problema de las copias solo existe cuando la attention guarda un latent que no se puede dividir.
- **Nivel 4:** Una receta del año pasado pasa el flag viejo de copias junto con el flag de attention. ¿Qué pasa en la versión fijada y qué escribes en su lugar? Esperado: el servidor lo reescribe a --attn-dp-size con --dp-size 1 e imprime un aviso de deprecación, con el flag viejo cuyo retiro vence después de fin de 2026; escribe --attn-dp-size, y sabe que copias combinadas con grupos de attention lanzan un error.
- **Nivel 4:** Un equipo afinó el primer token con un fragmento de 8192 y luego encendió ocho grupos de attention. ¿Por qué los prompts largos se volvieron más lentos? Esperado: el tamaño del fragmento se divide entre el conteo de grupos, así que cada grupo ahora hace prefill en fragmentos de 1024 y un prompt largo toma más pasos de planificador; el registro muestra los valores viejo y nuevo, y la ratio de admisión también se multiplicó por 0.3.

## Respuestas incorrectas

- "Ocho GPUs dan ocho veces la capacidad de KV." Bajo paralelismo de tensor con latent attention cada rank guarda la caché completa, así que ocho GPUs sostienen ocho copias y la capacidad de una; attention data parallelism es lo que la hace crecer con los grupos.
- "--dp-size 8 significa ocho grupos de attention." En la versión fijada --dp-size cuenta copias del modelo; los grupos de attention son --attn-dp-size, y la escritura vieja con el flag extra se reescribe con un aviso hasta que sea retirada.
- "Attention data parallelism solo cambia las capas de attention." También divide el tamaño del chunked prefill entre el conteo de grupos y multiplica la conservatividad del schedule por 0.3, así que cambian tanto el primer token como la admisión.
- "Úsalo en todo modelo para más capacidad." Para un modelo denso de grouped-query el paralelismo de tensor ya divide la caché sin copias; la posición del manual es grupos de attention iguales al tamaño de tensor solo para modelos expertos de latent attention.

## Enseñado en

[La sección de paralelismo de SGLang](../../../manuals/sglang-101/sections/6-1-tp-size-dp-size-and-attn-dp-size.md) explica ambos tipos de data parallelism, y [The KV pool and bytes per token](../../../manuals/sglang-101/sections/3-1-kv-bytes-per-token-and-the-kv-pool.md) trabaja el tamaño del latent.