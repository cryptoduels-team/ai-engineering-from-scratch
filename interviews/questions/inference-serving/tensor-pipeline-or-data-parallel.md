---
id: tensor-pipeline-or-data-parallel
title: Choose tensor, pipeline or data parallelism
card: inference-serving
kind: design
level: 2
roles: [inference-engineer]
rounds: [system-design, screen]
tags: [tensor-parallel, pipeline-parallel, data-parallel, nvlink, multi-gpu]
minutes: 10
lessons: []
manuals: [vllm-101#s-choose-tensor-pipeline-or-data-parallelism, sglang-101#s-tp-size-dp-size-and-attn-dp-size]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Tienes un modelo que no cabe en una GPU, o necesitas más rendimiento del que da una GPU. Cuéntame cómo eliges entre paralelismo de tensor, de pipeline y de datos, y qué cuesta cada uno en comunicación.

## Respuesta corta

Haz tres preguntas. Si el modelo cabe en una GPU con margen para la caché KV que necesitas, usa paralelismo de datos, una copia completa por GPU, y la salida crece con las copias. Si no cabe, pártelo: paralelismo de tensor dentro de una máquina cuando las GPUs tienen un enlace rápido y el conteo de GPUs divide las cabezas de atención, y paralelismo de pipeline cuando no o cuando el modelo necesita más de una máquina. El paralelismo de tensor habla después de cada capa, el de pipeline una vez por frontera de etapa, y el de datos nada entre copias.

## Respuesta completa

### Tres preguntas

| Pregunta | Si sí | Si no |
|---|---|---|
| ¿El modelo cabe en una GPU, con margen para la caché KV que necesitas? | Paralelismo de datos: una copia por GPU, `--data-parallel-size N`. | Parte el modelo; la siguiente pregunta decide dónde. |
| ¿El modelo partido cabe dentro de una máquina? | Mantén la partición dentro de la máquina; la siguiente pregunta escoge el layout. | Agrega paralelismo de pipeline entre máquinas. |
| ¿Las GPUs tienen NVLink, y el conteo de GPUs divide el modelo uniformemente? | Paralelismo de tensor, `--tensor-parallel-size N`. | Paralelismo de pipeline dentro de la máquina, `--pipeline-parallel-size N`. |

Entre máquinas: fija el tamaño de pipeline al número de máquinas y el tamaño de tensor a las GPUs de cada máquina. El tamaño de tensor debe dividir el conteo de cabezas de atención. Si las GPUs de una máquina no lo dividen, usa un tamaño de tensor de 1 y pon el conteo de GPUs completo en el tamaño de pipeline.

### Qué cuesta cada layout

| Layout | Qué parte | Comunicación | Mejor para |
|---|---|---|---|
| Tensor | cada capa entre GPUs | después de cada capa, así que necesita un enlace rápido | un modelo demasiado grande para una GPU, dentro de una máquina |
| Pipeline | las capas en etapas | una vez por frontera de etapa | un modelo demasiado grande para una máquina, o GPUs sin un enlace rápido |
| Datos | nada, cada GPU sostiene una copia | ninguna entre copias | más salida de un modelo que cabe |
| Experto | los expertos de un modelo de mixture-of-experts | antes y después de las capas de experto | modelos de expertos grandes |

El paralelismo de tensor también parte la caché KV, así que cada GPU tiene más margen para ella. Cuando los pesos llenan la mayor parte de una GPU, dos GPUs pueden sostener varias veces el espacio de caché de una. La excepción es un modelo con multi-head latent attention: guarda un latent comprimido por token que no puede partirse entre heads, de modo que cada proceso de tensor mantiene la caché completa y más ranks no agregan tokens. El attention data parallelism responde ese caso.

### Comprueba el enlace

El paralelismo de tensor envía datos después de cada capa. En GPUs unidas solo por PCIe, como dos L4s en un host, ese tráfico puede costar más de lo que la partición ahorra. La documentación de vLLM sugiere paralelismo de pipeline en tal máquina, porque envía datos solo en las fronteras de etapa, y también acepta un conteo de GPUs que no divide el modelo uniformemente. El manual no corrió ningún layout en sus dos L4s, así que mídelos uno contra el otro antes de elegir.

### Arranca una segunda máquina

Corre el script de prueba colectiva en ambas máquinas primero. Cuando la red y los drivers funcionan, cada proceso imprime sus líneas de éxito. Luego arranca el servidor con un lanzador que abarque las máquinas, y arranca la API en una sola máquina. El tráfico entre las máquinas no está encriptado y puede correr código del otro lado, así que mantenlo en una red privada.

### Cuenta los procesos

Con paralelismo de datos vLLM arranca un motor core por copia y un coordinador que los mantiene en paso. Con paralelismo de tensor arranca un worker por GPU bajo un motor core. En SGLang el world size es `--tp-size` por `--pp-size`, y las copias de `--dp-size` reciben un controlador que envía cada solicitud a una copia, round robin por defecto. Ese controlador no mira pools ni colas. En las dos L4s del manual, donde una tarjeta estaba compartida y su copia tenía un espacio de caché de 2,925 tokens contra 24,094, el par sirvió menos que una tarjeta en toda carga.

### Dale GPUs enteras a un grupo de tensor

Antes de que SGLang cargue pesos para un grupo de tensor, cada proceso mide su memoria libre y el grupo conserva el valor más pequeño. Si ese valor está bajo 90 por ciento de la memoria libre local, el servidor se detiene. En el par compartido la segunda tarjeta tenía 18.28 GB libres contra los 19.53 GB que la comprobación requería, así que `--tp-size 2` se negó a arrancar, y ningún flag apaga la comprobación. Cada proceso sostiene la misma porción de pesos y el mismo espacio de caché, de modo que la tarjeta más pequeña fija el tamaño para todas.

### Prompts muy largos

Para prompts de cientos de miles de tokens, vLLM puede partir una secuencia entre GPUs con paralelismo de contexto. Úsalo cuando una solicitud larga es el problema, no cuando muchas cortas lo son.

## Seguimientos

- **Nivel 2:** Dos GPUs en un host unidas solo por PCIe, y el modelo cabe en una. ¿Qué corres? Esperado: paralelismo de datos, dos copias completas, porque nada se mueve entre copias; el paralelismo de tensor pagaría después de cada capa sobre el enlace lento.
- **Nivel 3:** El modelo necesita dos máquinas de 8 GPUs. ¿Cómo fijas los tamaños, y qué compruebas primero? Esperado: tamaño de pipeline 2 para las máquinas y tamaño de tensor 8 dentro de cada una, con 8 dividiendo las cabezas de atención; corre la prueba colectiva en ambas máquinas primero y mantén el tráfico en una red privada, porque no está encriptado.
- **Nivel 3:** Paralelismo de tensor en dos GPUs donde una está compartida con otro job. ¿Qué hace SGLang en el arranque? Esperado: mide la memoria libre en cada proceso, conserva la más pequeña, y se detiene si está bajo 90 por ciento de la memoria libre local, porque cada proceso sostiene la misma porción y pool; dale al grupo GPUs enteras.
- **Nivel 4:** ¿Por qué el paralelismo de tensor no agrega capacidad KV cuando la atención guarda un latent por token? Esperado: esa atención guarda un latent comprimido por token que no puede partirse entre heads, de modo que cada proceso mantiene la caché completa; el attention data parallelism le da a cada grupo sus propias solicitudes y caché, de modo que la capacidad crece con los grupos.

## Respuestas incorrectas

- "El paralelismo de tensor es la forma por defecto de usar más GPUs." Es la forma de hacer que un modelo quepa; cuando el modelo cabe, el paralelismo de datos agrega salida sin tráfico entre copias, y el paralelismo de tensor sobre PCIe puede costar más de lo que ahorra.
- "Más copias siempre significan más rendimiento." Solo cuando cada copia tiene más o menos el mismo espacio de caché; un par donde una copia tenía una octava parte del espacio de caché sirvió menos que una tarjeta, porque el controlador round-robin le alimentó la mitad de las solicitudes.
- "El paralelismo de pipeline es solo para varias máquinas." Dentro de una máquina es la elección cuando las GPUs carecen de un enlace rápido o cuando el conteo de GPUs no divide el modelo uniformemente.
- "Cualquier conteo de GPUs funciona con paralelismo de tensor." El tamaño debe dividir el conteo de cabezas de atención del modelo; de lo contrario usa un tamaño de tensor de 1 y pon el conteo completo en el tamaño de pipeline.

## Enseñado en

[Choose tensor, pipeline, or data parallelism](../../../manuals/vllm-101/sections/6-1-choose-tensor-pipeline-or-data-parallelism.md) da el árbol de decisión, y [la sección de paralelismo de SGLang](../../../manuals/sglang-101/sections/6-1-tp-size-dp-size-and-attn-dp-size.md) agrega la comprobación de balance de memoria y el par desigual.