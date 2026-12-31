# SGLang como motor de rollouts de RL

> En aprendizaje por refuerzo el servidor pasa a ser parte del bucle de entrenamiento, así que su memoria, sus pesos, y sus log probabilidades se vuelven problema del entrenador.

Entrenas un modelo con GRPO. En cada paso, un servidor de inference escribe miles de respuestas, una función de recompensa las puntúa, y el entrenador actualiza los pesos. Luego el servidor debe responder los siguientes prompts con los pesos nuevos, en las mismas GPUs que el entrenador acaba de usar. Un motor de serving construido para chat nunca tuvo que devolver su memoria ni cambiar sus pesos mientras corre. Nunca tuvo que iguar los números de otro programa hasta el último bit.

Al terminar esta sección puedes describir un paso de RL con SGLang como motor de rollouts. También puedes nombrar los endpoints de SGLang que llama cada fase. También puedes elegir un método de transferencia de pesos y decir qué cubre "true on-policy" y qué no. El ejemplo es Miles v0.1.2 (commit `a22fd824`), el framework de RL que RadixArk mantiene junto a SGLang.

## El recibo de entrenar con números viejos

Miles es un fork de slime, un framework de RL de THUDM, y conserva el historial de slime. RadixArk lo describe como "Enterprise-Grade Reinforcement Learning for Large-Scale Model Post-Training". La documentación nunca define "enterprise". En el código significa tres cosas: comprobaciones de corrección entre rollout y entrenamiento, recuperación de fallos del motor, y observabilidad.

Cada una de esas existe porque RL cambia lo que es un servidor de inference. La salida del servidor son los datos de entrenamiento. Las log probabilidades que reporta son la "old policy" en la razón de PPO y GRPO. Así que cualquier diferencia numérica entre los kernels de SGLang y los del entrenador se vuelve un sesgo en el gradiente. Miles es el recibo de entrenar con números que el servidor no produjo.

## El bucle que toma el servidor prestado

El driver de entrenamiento es corto a propósito. En v0.1.2, `train.py` tiene 175 líneas. Estas son las líneas de un paso cuando el entrenador y SGLang comparten GPUs:

```python
for rollout_id in range(args.start_rollout_id, args.num_rollout):
    await inference_controller.prepare_rollout(rollout_id)
    rollout_data_pack = await rollout_executor.get(rollout_id)

    if args.offload_rollout:
        ...
            offload_tags = [GPU_MEMORY_TYPE_CUDA_GRAPH]
            if "kv_cache" in args.offload_rollout_level:
                offload_tags.append(GPU_MEMORY_TYPE_KV_CACHE)
            if "weight" in args.offload_rollout_level:
                offload_tags.append(GPU_MEMORY_TYPE_WEIGHTS)
            await inference_controller.offload(tags=offload_tags)
    ...
        await actor_model.train(rollout_id, rollout_data_pack)
    ...
            await offload_train()
            if args.offload_rollout:
                await inference_controller.onload_weights()
        await update_weights(args, actor_model, rollout_executor, inference_controller, rollout_id=rollout_id)
        if args.offload_rollout:
            await inference_controller.onload_kv()
```

Lee esto como un alquiler. SGLang genera y puntúa el rollout. SGLang libera sus CUDA graphs, su caché KV, y sus pesos. El entrenador carga, entrena, y se descarga a sí mismo. SGLang recupera sus pesos, recibe los pesos nuevos, y luego recupera su caché KV y sus CUDA graphs. [La figura 7.2b](#fig-7-2b) muestra qué memoria está en la GPU en cada fase.

```figure
id: fig-7-2b
kind: timeline
title: memoria de GPU a través de un paso de RL colocados
claim: SGLang y el entrenador nunca usan la GPU a la vez en este modo, y SGLang recupera su caché KV solo tras llegar los pesos nuevos.
caption: Lee de izquierda a derecha, una columna por fase de train.py. Una celda llena significa que la memoria está en la GPU. De train.py e inference_controller.py en Miles en v0.1.2.
```

## Lo que SGLang estándar le da al entrenador

El alquiler funciona a través de endpoints HTTP de SGLang que existen en v0.5.22 estándar {{code}}. La guía de RL de SGLang enuncia la regla de diseño. SGLang actúa como una biblioteca que el entrenador llama, no como un framework que posee el bucle {{docs}}. Miles maneja cada motor como un proceso `sglang serve` ordinario sobre HTTP.

**Liberación de memoria:** `POST /release_memory_occupation` libera memoria de GPU por tag, y `POST /resume_memory_occupation` la devuelve. El servidor necesita `--enable-memory-saver`, que está apagado por defecto.

Los tags son `kv_cache`, `weights` y `cuda_graph`. La documentación lista solo los dos primeros, y el código acepta los tres, así que gana el código. El ahorrador libera memoria física pero conserva las direcciones virtuales. Así, los CUDA graphs capturados siguen válidos sin recapturarlos. La llamada afirma que el servidor está ocioso, así que pausa la generación primero.

**Pausa y reanudación:** `POST /pause_generation` toma un modo. El valor por defecto de SGLang es `abort`, que termina cada petición en marcha. Miles usa `retract` por defecto. Ese modo devuelve las peticiones en marcha a la cola para que hagan prefill de nuevo tras la actualización. Un tercer modo, `in_place`, conserva su caché KV de los pesos viejos.

**La sesión de actualización de pesos:** `begin_weight_update`, luego una o más llamadas `update_weights_from_*`, luego `end_weight_update`. La sesión existe porque las capas cuantizadas necesitan un reempaquetado único después de la carga. Hacerlo una vez por refit es más barato que una vez por bucket.

Después de la sesión, `update_weight_version` sella la nueva versión. Una petición que vivió un refit reporta rangos de `weight_versions` en su `meta_info`. Así puedes ver qué tokens vinieron de qué pesos. [La figura 7.2](#fig-7-2) muestra una actualización con la transferencia por defecto.

```figure
id: fig-7-2
kind: sequence
title: una actualización de pesos entre Miles y SGLang
claim: Una actualización de pesos es una sesión: pausa, begin, envía cada bucket, end con un reempaquetado, fija la versión, y reanuda.
caption: Lee de arriba abajo. Las filas 3 y 4 se repiten una vez por bucket de la transferencia por defecto de broadcast NCCL. De weight_update/session.py y protocols/broadcast.py en Miles en v0.1.2 y los endpoints en http_server.py en v0.5.22.
```

## Cuatro maneras de mover los pesos

Miles elige la transferencia con `--update-weight-transfer-mode` {{code}}:

| Modo | Cómo se mueven los bytes | Dónde encaja |
|---|---|---|
| `broadcast` (por defecto) | un grupo NCCL por etapa de pipeline, el rank 0 del entrenador transmite cada bucket a cada GPU del motor | GPUs de entrenador y motor separadas |
| `broadcast_packed` | el mismo grupo, un tensor de bytes plano por bucket | Megatron, no colocados |
| `p2p` | Mooncake RDMA escribe en las direcciones de GPU que publica cada rank del motor | MoE multi-nodo |
| `disk-delta` | los bytes cambiados del checkpoint van a almacenamiento compartido, y cada motor parchea una copia local | sin ruta RDMA ni NCCL |

Con `--colocate`, Miles ignora este flag y siempre envía handles de CUDA IPC a través de `/update_weights_from_tensor`. Un equipo que fija `p2p` en una ejecución colocadas mide lo incorrecto y nunca se entera.

**El equipo de Miles reporta** timings de P2P en clusters H100 con un bucket de 1 GB {{team 2026-10}}. Qwen3-235B-A22B en 8 nodos pasó de 10,754 ms con broadcast NCCL a 3,162 ms, 71% menos. Kimi-K2 en 32 nodos pasó de 53,279 ms a 7,227 ms, 86% menos. En un nodo P2P fue más lento: GLM-4.7-9B-Flash tomó 68.6% más y una prueba de GLM-5 de 4 capas tomó 72.2% más. La razón está en el diseño. Broadcast envía el modelo completo a cada rank del motor, y con expert parallelism cada rank necesita solo una fracción de él.

**RadixArk reporta** que cerca del 2% de los parámetros BF16 cambian en un paso {{team 2026-08}}. Para GLM-4.7-Flash la carga de disk-delta cayó de 62.4 GB a 0.69 a 0.83 GB por actualización. Eso supone una pausa de generación de 3 a 5 s. Estos son sus números del post de Miles v0.1 del 2026-08-18. No los reproducimos.

**Nuestra posición:** empieza colocados en un nodo con la ruta de CUDA IPC. Cambia a GPUs separadas solo cuando el tiempo de rollout domina el paso. Elige `p2p` solo para MoE multi-nodo, donde la tabla del proveedor muestra la ganancia, y conserva `broadcast` en todas partes más.

## True on-policy, y dónde se termina

Aquí el motor de serving y el entrenador deben acordar en un número. Dale a SGLang y a Megatron o FSDP los mismos pesos y los mismos tokens. Sus kernels aun pueden devolver log probabilidades distintas, porque sus reducciones corren en otro orden. Entonces la razón de PPO mezcla "la política cambió" con "los kernels difieren". Miles reporta la brecha como `train/train_rollout_logprob_abs_diff`, que debería ser exactamente 0 en modo true on-policy.

Dos hechos de SGLang importan primero. SGLang devuelve log probabilidades después de la escala de temperatura. No lo hace si la petición es greedy o si `SGLANG_RETURN_ORIGINAL_LOGPROB` está fijado, como explica [la sección 4.6](#s-deterministic-inference-and-logprobs). A veces el rollout muestrea con una temperatura distinta de 1, y el entrenador computa log probabilidades con temperatura 1. Entonces el entrenador ve una diferencia que ningún kernel causa.

Segundo, `--rl-on-policy-target` acepta un solo valor en v0.5.22, `fsdp`, y fuerza inference determinista {{code}}. Ese modo reemplaza los kernels de multiplicación de matrices, softmax, y normalización con versiones invariantes al batch y fuerza el muestreador de PyTorch. También apaga la radix cache salvo que el backend de atención sea `fa3`, `fa4`, `triton`, o `ascend`.

Miles se construye sobre eso con un plan de lanzamiento que fija flags concordantes en ambos lados. La cobertura es estrecha. En v0.1.2 el único perfil de modelo es Qwen3 denso: Qwen3-0.6B, Qwen3-4B, Qwen3-4B-Base, y Qwen3-4B-Instruct-2507. Tres issues abiertos en el repositorio de Miles muestran dónde la paridad bitwise aún se rompe:

- **Issue #1485:** las salidas de `down_proj` de Qwen3-4B difieren con tensor parallel 2. SGLang suma 38 resultados parciales en dos grupos de 19, y Miles los suma en un árbol por pares. La suma BF16 no es asociativa {{issue radixark/miles#1485}}.
- **Issue #3714:** el serving determinista fija el límite de canal NCCL en 8 mientras el entrenador usa 24. La transferencia de pesos falla entonces con `Message truncated : received 6144 bytes instead of 2048` {{issue radixark/miles#3714}}.
- **Issue #3277:** después de un retract, el re-prefill bajo los pesos nuevos sobreescribe las rutas MoE registradas. La respuesta lleva entonces rutas nuevas con log probabilidades viejas {{issue radixark/miles#3277}}.

**Nuestra posición:** trata true on-policy como un diagnóstico para modelos Qwen3 densos, no como un interruptor para cada ejecución. Registra la brecha de log-probabilidad en cada ejecución de todos modos. Una brecha grande significa un problema de conversión o de kernel, y ningún algoritmo de RL arregla eso.

## Lo que medimos con Miles en un GB10

Corrimos GRPO con la imagen `radixark/miles:latest` en un solo NVIDIA GB10. La imagen contenía el commit `08752a12` de Miles y SGLang `0.5.22.dev46+g7b6993a`. El modelo fue `Qwen/Qwen3-0.6B` en GSM8K, con FSDP y SGLang colocados en la única GPU. Cada uno de los 12 pasos muestreó 32 prompts 8 veces, hasta 1,024 tokens de respuesta, con temperatura 1. SGLang tenía una fracción de memoria de 0.4.

```listing
title: un paso GRPO, como lo registra Miles
source: capture/gpu/out-miles/plain-excerpt.log
lang: text
note: Las métricas de rollout y entrenamiento del primer paso, una actualización de pesos, y una advertencia. Las líneas largas están recortadas.
---
metrics.py:94 - perf 0: {'rollout/raw_reward_unfiltered': 0.62890625, 'rollout/num_training_samples': 256, 'rollout/episode_raw_reward': 0.62890625, 'rollout/episode_response_length/mean': 739.92578125, 'rollout/episode_response_length/median': 759.5, 'rollout
{'train/loss': -4.656612873077393e-10, 'train/pg_loss': -4.656612873077393e-10, 'train/entropy_loss': 0.0, 'train/pg_clipfrac': 0.0, 'train/ppo_kl': 0.0, 'train/ess_ratio': 1.0, 'train/train_rollout_logprob_abs_diff': 0.015336457639932632, 'train/train_rollout_kl': 0.0006840902497060597, 'train/grad_norm': 0.5216571092605591, 'train/lr-pg_0': 1e-06, 'train/step': 0}
timer.py:42 - Timer update_weights end (elapsed: 0.7s)
[2026-10-17 15:55:01] post-warmup freeze_gc failed
```

**Medimos** el tiempo del paso por fase. El rollout de SGLang tomó una mediana de 57.2 s, a unos 3,113 tokens por segundo. El entrenador luego recomputó log probabilidades en 25.2 s y entrenó en 80.3 s. La actualización de pesos hacia SGLang tomó 0.65 s a través de CUDA IPC. Liberar la memoria de SGLang tomó una mediana de 0.8 s y como máximo 4.0 s, y recuperarla tomó 0.9 s.

```figure
id: fig-7-2c
kind: chart
title: Un paso GRPO en un GB10, por fase
claim: En un GB10, las fases del entrenador tardaron 1.8 veces más que el rollout de SGLang, y actualizar pesos tomó menos de un segundo.
caption: Segundos medianos por fase sobre 12 pasos. El azul es la generación de SGLang y el violeta, el entrenador. El ámbar es la actualización de pesos y la liberación de memoria entre ellos. De capture/gpu/summary/miles-gb10.json.
```

El rollout no fue el cuello de botella a este tamaño. Para un modelo 0.6B en una GPU, un motor de serving más rápido ahorraría como máximo un tercio del paso. Es un 35 por ciento. La actualización de pesos y la liberación de memoria, de las que trata gran parte de esta sección, costaron 2.4 s. El paso tomó unos 165 s, sumados desde las medianas de fase.

La diferencia entre los logaritmos de las probabilidades se mantuvo entre 0.0143 y 0.0163 durante los 12 pasos. El modo estrictamente basado en la política actual busca reducirla a 0. El modo convencional no lo consigue. La recompensa sin normalizar fluctuó entre 0.586 y 0.758. Doce pasos no bastan para demostrar aprendizaje. Esta prueba mide tiempos y discrepancias, no la evolución del entrenamiento.

### Forty-eight steps

Luego corrimos el mismo trabajo por 48 pasos con la misma configuración: fracción de memoria 0.4 y temperatura 1. Usamos primero la seed por defecto. A través de esos pasos la política empezó a aprender. El rollout se volvió más rápido a medida que lo hacía.

```listing
title: el último paso GRPO de 48
source: capture/gpu/out-miles/plain-48-excerpt.log
lang: text
note: Las métricas de rollout y entrenamiento del paso 47, la salida del scheduler, y el estado del trabajo. Las líneas largas están recortadas.
---
metrics.py:94 - perf 47: {'rollout/raw_reward_unfiltered': 0.79296875, 'rollout/num_training_samples': 256, 'rollout/episode_raw_reward': 0.79296875, 'rollout/episode_response_length/mean': 421.73046875, 'rollout/episode_response_length/median': 369.5, 'rollou
{'train/loss': -3.4924596548080444e-09, 'train/pg_loss': -3.4924596548080444e-09, 'train/entropy_loss': 0.0, 'train/pg_clipfrac': 0.0, 'train/ppo_kl': 0.0, 'train/ess_ratio': 1.0, 'train/train_rollout_logprob_abs_diff': 0.014126655645668507, 'train/train_rollo
Subprocess scheduler_0 (pid=3263) crashed with exit code -15. Triggering SIGQUIT for cleanup...
Job 'raysubmit_MKE9XLVeZ87U7iQV' succeeded
```

**Medimos** una recompensa cruda media de 0.636 sobre los primeros 8 pasos y 0.758 sobre los últimos 8. Las respuestas se hicieron más cortas. Su longitud media cayó de 724 a 447 tokens. La parte de muestras cortadas en el límite de 1,024 tokens cayó de 0.33 a 0.08. SGLang tenía menos tokens que hacer, así que el rollout cayó de 60.2 s a 32.7 s por paso. Su rate subió de 3,084 a 3,501 tokens por segundo.

```figure
id: fig-7-2d
kind: chart
title: Cuarenta y ocho pasos GRPO en un GB10
claim: A través de 48 pasos la recompensa cruda subió de una media de 0.636 a 0.758, y la parte de muestras cortadas bajó de 0.33 a 0.08.
caption: Recompensa cruda y la parte de muestras cortadas en 1,024 tokens para cada paso de la seed por defecto. Las líneas discontinuas son las recompensas crudas de las seeds 2 y 3. Las medias son sobre los primeros 8 y los últimos 8 pasos. De capture/gpu/summary/miles-gb10.json.
```

De un paso al siguiente la recompensa cambió hasta 0.207, de 0.801 en el paso 30 a 0.594 en el paso 31. Lee la tendencia desde las medias de 8 pasos, no desde un paso.

La brecha de log-probabilidad no se movió. Fue 0.0153 sobre los primeros 8 pasos y 0.0146 sobre los últimos 8, y se mantuvo entre 0.0138 y 0.0162 en los 48. En 48 pasos de esta ejecución 0.6B, el entrenamiento no cerró la brecha. Miles atribuye la brecha a diferencias entre los kernels de SGLang y FSDP. El modo true on-policy es la parte de Miles que trabaja en ello.

Las últimas líneas del log también necesitan una nota. El scheduler de SGLang imprimió `crashed with exit code -15`, y el trabajo de Ray reportó éxito después. El código de salida -15 significa que el scheduler recibió SIGTERM, aquí al final de un trabajo terminado. Alerta sobre el estado del trabajo, no sobre esa línea sola.

Dos líneas del log vale la pena conocerlas antes de confiar en una ejecución. Cerca del 30 por ciento de las muestras de la ejecución de 12 pasos tocaron el límite de 1,024 tokens. Fue el 20 por ciento en los 48 pasos. Así que la recompensa incluye respuestas cortadas antes del final. Y SGLang imprimió `post-warmup freeze_gc failed` una vez al arrancar. El entrenamiento corrió normalmente después de ello, así que la advertencia no costó nada aquí.

### Dos seeds más

Corrimos los mismos 48 pasos dos veces más, con `MILES_SEED=2` y `MILES_SEED=3`. La variable fija la seed de entrenamiento y la de rollout. El GB10 se apagó tres veces bajo esta carga el 2026-10-18, y su lista de arranque muestra tres arranques cortos ese día. Así que estas ejecuciones tuvieron un guard. Un script pausó el contenedor cuando la GPU llegó a 84 C, o 80 C en los primeros 30 minutos. Reanudó el contenedor después de unos 45 a 60 segundos, a 72 C o menos.

En las 9.3 horas de las seeds 2 y 3, el contenedor estuvo pausado cerca del 58 por ciento del tiempo. Una pausa detiene el proceso y no cambia su aritmética. Así que leemos la recompensa, las longitudes, la parte cortada, y la brecha de log-probabilidad como válidos. No probamos esto con una ejecución pausada y otro sin pausa de la misma seed. Los tiempos de rollout no, y no los reportamos para las seeds 2 y 3.

```listing
title: el último paso de la seed 2
source: capture/gpu/out-miles/plain-48-s2-excerpt.log
lang: text
note: Las métricas de rollout y entrenamiento del paso 47 con MILES_SEED=2, y el estado del trabajo. Las líneas largas están recortadas.
---
metrics.py:94 - perf 47: {'rollout/raw_reward_unfiltered': 0.6484375, 'rollout/num_training_samples': 256, 'rollout/episode_raw_reward': 0.6484375, 'rollout/episode_response_length/mean': 514.0390625, 'rollout/episode_response_length/median
{'train/loss': -5.122274160385132e-09, 'train/pg_loss': -5.122274160385132e-09, 'train/entropy_loss': 0.0, 'train/pg_clipfrac': 0.0, 'train/ppo_kl': 0.0, 'train/ess_ratio': 1.0, 'train/train_rollout_logprob_abs_diff': 0.014963770285248756,
Job 'raysubmit_y4umCbEa8Qp5Bbad' succeeded
```

| Media, primeros 8 pasos / últimos 8 pasos | Seed por defecto | Seed 2 | Seed 3 |
|---|---|---|---|
| Recompensa cruda | 0.636 / 0.758 | 0.653 / 0.736 | 0.614 / 0.766 |
| Longitud de respuesta, tokens | 724 / 447 | 712 / 480 | 734 / 456 |
| Parte cortada en 1,024 tokens | 0.33 / 0.08 | 0.30 / 0.12 | 0.34 / 0.09 |
| Brecha de log-probabilidad | 0.0153 / 0.0146 | 0.0153 / 0.0150 | 0.0156 / 0.0146 |

**Medimos** el mismo resultado con las tres seeds. La recompensa subió, las respuestas se hicieron más cortas, y menos de ellas fueron cortadas. La brecha de log-probabilidad se mantuvo entre 0.0136 y 0.0164 en los 144 pasos. El mayor cambio de recompensa de un paso al siguiente fue 0.207, 0.160, y 0.203 para las tres seeds.

### True on-policy no arrancó en un GB10

Luego fijamos `--true-on-policy-mode` con los flags del ejemplo Triton de Miles. SGLang arrancó, y el entrenador se detuvo 61 segundos después de que empezó el launcher.

```listing
title: el entrenador FSDP rechaza la atención Triton
source: capture/gpu/out-miles/true-on-policy-error.log
lang: text
note: La primera línea del launcher, el error del entrenador, y el init fallido. Las líneas largas están recortadas.
---
[2026-10-17 16:28:41.340 launcher] common.py:290 - EXEC: mkdir -p /root/lab/mode
ValueError: Specified `attn_implementation="triton"` is not supported. The only possible arguments are `attn_implementation="eager"`, `"paged|eager"`, `"attn_implementation=flash_attention_2"`, `"attn_implementation=paged|flash_attention_2"`, `"attn_implementa
[2026-10-17 16:29:42.606 trainer_controller_actor] cell.py:251 - ft op=execute phase=fail cell=trainer-engine-actor-00000 fn=init elapsed_s=0.7
```

El valor del flag vino del ejemplo equivocado. En el actor FSDP, el bridge de atención Triton de SGLang se enciende solo cuando `torch.version.hip` está fijado, lo que significa GPUs AMD {{code}}. En una GPU NVIDIA el valor va directo a transformers, que no tiene ninguna atención llamada `triton`.

El único contrato true on-policy en Miles empareja el backend `fa3` de SGLang con `flash_attention_3` en FSDP {{code}}. Corrimos el trabajo otra vez con los flags del contrato para ver dónde se detiene.

```listing
title: los flags del contrato en un GB10
source: capture/gpu/out-miles/true-on-policy-fa3-error.log
lang: text
note: El arranque de SGLang, su fallo, y el primero y el último de los errores de rollout que siguieron. Los prefijos de proceso están recortados.
---
[2026-10-17 21:03:03] Enable deterministic inference because of legacy rl_on_policy_target.
AssertionError: FlashAttention v3 Backend requires SM>=80 and SM<=90. Please use `--attention-backend flashinfer`.
[2026-10-17 21:03:24] Received sigquit from a child process. It usually means the child failed.
[2026-10-17 21:03:30.637 rollout_executor] http_utils.py:241 - Error: Server error '503 Service Unavailable' for url 'http://172.17.0.3:20035/generate'
[2026-10-17 22:06:46.137 rollout_executor] http_utils.py:241 - Error: Server error '503 Service Unavailable' for url 'http://172.17.0.3:20035/generate'
```

SGLang se detuvo 21 segundos después de arrancar. Su backend FA3 acepta GPUs desde SM 8.0 hasta SM 9.0, y el GB10 es SM 12.1. Con la imagen de Miles que corrimos, en el commit 08752a12, el único contrato true on-policy necesita FA3. Por eso no puede arrancar en un GB10.

Lo que pasó después es la parte que hay que recordar. El motor de rollout ya no estaba, pero el trabajo de Miles no se detuvo. Su bucle de rollout seguía enviando peticiones al router, que respondía `503 Service Unavailable`. El log contiene unas 200,000 de esas errores durante 63 minutos, hasta que detuvimos el contenedor. El trabajo nunca reportó un fallo. No registramos la GPU durante esa hora.

**Sobre el GB10:** antes de planear una ejecución true on-policy, comprueba que tu GPU y tu imagen tengan ambos kernels del contrato. Luego vigila el log del servidor SGLang, no solo el entrenador, porque un motor de rollout muerto puede parecer uno lento. En la imagen que corrimos, en el commit 08752a12 de Miles, ese contrato significa FlashAttention 3 en ambos lados, una ruta escrita para GPUs Hopper.

## Miles corre con su propio SGLang

Miles no usa el lanzamiento de SGLang que describe el resto de este manual. Su imagen Docker se construye sobre `lmsysorg/sglang:v0.5.21` y hace checkout de la rama `sglang-miles`. El lock de lanzamiento v0.1.2 fija el commit de SGLang `b84bec5761a6`. La documentación de Miles lo dice claro: un `sglang` estándar o un Megatron-LM upstream instalado junto a Miles no funciona {{docs}}.

Al menos cuatro cosas que Miles llama no existen en v0.5.22: el endpoint `/pull_weights` para disk-delta, `register_lora_adapter`, `get_parallelism_info`, y el flag `--true-on-policy-contract`.

Esa rama es un resumen justo de esta sección. RL le pide a un motor de serving cosas que los usuarios de serving nunca pidieron. Debe devolver memoria y cambiar pesos en una sesión. Debe reportar qué pesos produjeron cada token e iguar otro programa bit por bit. Algunas de esas peticiones ya están en SGLang estándar. El resto vive en una rama hasta que están listos.

**Un incidente real:** el issue #860 en el repositorio de Miles reporta que `/release_memory_occupation` "silently does nothing" para modelos con atención de ventana deslizante {{issue radixark/miles#860}}. El pool KV de ventana deslizante apaga el ahorrador de memoria en su constructor. Por eso una ejecución colocada se queda sin memoria cuando arranca Megatron. Un usuario vio 30.19 GB de pool KV quedarse residentes en DeepSeek-V4-Flash. El issue estaba abierto el 2026-10-16. Comprueba que cada tag de memoria realmente libere memoria en un modelo nuevo antes de confiar en la colocación.

```takeaways
- Fija la imagen de Miles y su lock de lanzamiento, y nunca mezcles un SGLang estándar dentro.
- Pausa la generación antes de liberar memoria, porque la liberación afirma un servidor ocioso.
- Empieza colocados en un nodo, y espera que `--colocate` anule el modo de transferencia.
- Elige `p2p` solo para runs MoE multi-nodo, y mide el tiempo de actualización primero.
- Registra la brecha de log-probabilidad de rollout y entrenamiento en cada run. En nuestros runs de 48 pasos, el entrenamiento no la cerró.
- Lee la recompensa desde medias sobre varios pasos, porque un paso puede moverla en 0.2.
- Pausa un trabajo de RL largo cuando la GPU se calienta. Esperamos que una pausa cambie solo el timing, y no probamos eso directamente.
- Fija `SGLANG_RETURN_ORIGINAL_LOGPROB` cuando la temperatura del rollout no es 1 y el entrenador computa log probabilidades con temperatura 1.
- Trata true on-policy como un diagnóstico Qwen3 denso en v0.1.2.
- Comprueba que tu GPU y tu imagen tengan ambos kernels del contrato true on-policy.
- Alerta sobre los errores propios del servidor de rollout, porque el entrenador puede seguir esperando a un motor muerto.
```

Sources: Miles at v0.1.2 (a22fd824): train.py, release-lock.json, docker/Dockerfile, docs/developer/versions.md, miles/ray/rollout/inference_controller.py, miles/backends/training_utils/weight_update/protocol.py, session.py, protocols/broadcast.py, protocols/cuda_ipc.py, protocols/p2p.py, protocols/delta.py, miles/true_on_policy/model_profiles.py, docs/advanced/p2p-weight-transfer.md; SGLang at v0.5.22: python/sglang/srt/entrypoints/http_server.py, python/sglang/srt/managers/io_struct.py (PauseGenerationReqInput), python/sglang/srt/managers/scheduler_components/weight_updater.py, python/sglang/srt/constants.py, python/sglang/srt/arg_groups/fields/exec_.py, python/sglang/srt/arg_groups/choices.py, python/sglang/srt/arg_groups/attention_hook.py, python/sglang/srt/layers/logprob_processor.py, docs/docs/advanced_features/sglang_for_rl.mdx; Miles issues #860, #1485, #3277, #3714; RadixArk and LMSYS posts: lmsys.org/blog/2025-11-19-miles and lmsys.org/blog/2026-08-18-miles-v0-1. Miles at 08752a12: miles/backends/fsdp_utils/actor.py, miles/true_on_policy/schema.py, examples/infra_features/true_on_policy/run_simple.py and run_simple_amd_triton.py. capture/gpu/miles_grpo.py, capture/gpu/miles_summary.py, capture/gpu/out-miles/plain-excerpt.log, capture/gpu/out-miles/plain-48-excerpt.log, capture/gpu/out-miles/plain-48-s2-excerpt.log, capture/gpu/out-miles/plain-48-s3-excerpt.log, capture/gpu/out-miles/plain-48-thermostat.log, capture/gpu/out-miles/true-on-policy-error.log, capture/gpu/summary/miles-gb10.json. capture/gpu/out-miles/true-on-policy-fa3-error.log, capture/gpu/incidents/gb10-boot-list.txt
