---
id: sleep-mode-for-rl-rollouts
title: Sleep, wake and weight updates for an RL loop
card: inference-serving
kind: concept
level: 2
roles: [inference-engineer]
rounds: [ml-depth, system-design]
tags: [sleep-mode, rl-rollout, weight-update, logprobs, dev-mode]
minutes: 8
lessons: []
manuals: [vllm-101#s-use-vllm-as-an-rl-rollout-engine]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Tu trainer de RL comparte sus GPUs con el servidor vLLM que genera los rollouts. Entre pasos de rollout el trainer necesita la memoria GPU de vuelta, y tras cada paso el servidor necesita los pesos nuevos. ¿Qué te da vLLM para este bucle, y qué puede salir mal en la versión fijada?

## Respuesta corta

vLLM tiene rutas de modo de desarrollo para el bucle: el modo sleep libera memoria GPU en `/sleep` y la recupera en `/wake_up`, `/pause` y `/resume` detienen y reinician la generación, y una transferencia de pesos corre a través de `/init_weight_transfer_engine`, `/start_weight_update` y `/finish_weight_update`, sobre NCCL entre GPUs o a través de CUDA memory handles en una máquina. En el nivel 1 el sleep conserva los pesos, y en el nivel 2 también los suelta, lo cual encaja con un paso donde el trainer envía pesos nuevos de todos modos. Tres problemas son conocidos en 0.31.0: un wake de nivel 2 no recarga un modelo proponente especulativo, un sleep de nivel 2 limpia los KV scales calibrados, y una actualización de pesos durante el sleep detiene el motor, así que despierta primero, recarga, restablece la caché de prefijos y lee los contadores de aceptación.

## Respuesta completa

### El bucle

Un paso de RL tiene dos mitades. La mitad de rollout genera respuestas con los pesos actuales. La mitad de entrenamiento computa un loss y actualiza los pesos, y el generador necesita los pesos nuevos antes del siguiente rollout. En un mismo conjunto de GPUs las dos mitades se turnan en la misma memoria, de modo que el generador debe dar su memoria de vuelta durante el entrenamiento y tomarla de nuevo después.

### Las piezas

Todas estas rutas existen solo cuando el servidor arranca con `VLLM_SERVER_DEV_MODE=1`. Liberan memoria, reemplazan pesos y corren métodos en cada proceso de trabajo, así que nunca expongas un servidor en este modo fuera de la red del trainer; lígalo al host local cuando lo pruebes a mano.

- **Modo sleep.** Arranca con `--enable-sleep-mode`. `/sleep?level=1` libera la caché KV y otra memoria y conserva los pesos; el nivel 2 suelta los pesos también. `--sleep-preserve-parameter-names` conserva los pesos congelados en la GPU para que no se muevan cada paso. `/is_sleeping` reporta el estado.
- **Pause y resume.** `/pause` detiene la generación nueva y puede abortar las solicitudes en corrida, esperar por ellas o conservarlas; `/resume` arranca de nuevo.
- **Actualizaciones de pesos.** El trainer inicia una transferencia, llama a start, envía los pesos, llama a finish, y registra la versión con `/update_weight_version` para que los siguientes rollouts queden etiquetados.
- **Llamadas colectivas.** `/collective_rpc` corre un método en cada proceso de trabajo, para configuración inicial que vLLM no cubre.
- **Lanzamiento externo.** Con el backend de lanzador externo, un lanzador como torchrun arranca los procesos de trabajo de vLLM dentro de los procesos del trainer.

### Lo que vio el manual

Un sleep de nivel 1 con Qwen3-0.6B en una L4: cada POST devolvió 200 con un cuerpo vacío, el sleep tomó 1.9 s, la memoria GPU cayó de 14,861 a 4,245 MiB y volvió tras el wake, y la línea del registro leía `Sleep mode freed 10.37 GiB memory`. Ese es el único timing que tiene el manual; un sleep de nivel 2 y una actualización de pesos no se cronometraron.

### Qué puede salir mal en 0.31.0

- Un wake de nivel 2 no recarga un modelo proponente especulativo. La recarga cubre solo el modelo objetivo, de modo que el modelo objetivo rechaza cada token de propuesta y decodificación cae a cerca de la velocidad sin especulación. La salida sigue siendo correcta y no aparece ningún error. El issue está abierto.
- Un sleep de nivel 2 limpia los KV scales calibrados en algunos checkpoints con una caché FP8. La primera solicitud tras una recarga devolvió logprobs NaN y un primer token equivocado. El siguiente release lo arregla.
- Una actualización de pesos durante el sleep hace segfault al engine. El API server se queda arriba y cada solicitud posterior falla. El issue está abierto.

Así que tras cada wake de nivel 2, recarga los pesos, restablece la caché de prefijos y lee los contadores de aceptación especulativos. Una recarga no trae de vuelta los KV scales limpiados en 0.31.0; el release 0.32.0 arregla ese caso. Despierta siempre al servidor antes de que el trainer envíe pesos.

### La brecha de logprobs

El trainer compara las logprobs que devolvió el servidor con las que computa él mismo. Nunca coinciden exactamente, porque los kernels difieren; una brecha pequeña y estable es normal, y una brecha creciente significa que los pesos no llegaron al generador. Comprueba qué valor devuelve el servidor primero. `--logprobs-mode raw_logprobs`, el valor predeterminado, da la logprob sobre el vocabulario completo; `processed_logprobs` la da después de que los settings de muestreo cambian la distribución. Con top-p 0.9 el modo sin procesar coincidió con una referencia de vocabulario completo con una brecha absoluta mediana de 0.005, y el modo processed fue más alto menos el registro de la masa conservada, un shift mediano de unos 0.053. Casa el modo con la forma en que el trainer puntúa tokens.

## Seguimientos

- **Nivel 2:** ¿Cuál es la diferencia entre los dos niveles de sleep? Esperado: el nivel 1 libera la caché KV y otra memoria y conserva los pesos; el nivel 2 suelta los pesos también, lo cual calza con un paso donde llegan pesos nuevos de todos modos y cuesta una recarga.
- **Nivel 3:** Tras un wake de nivel 2 la salida es correcta pero decodificación corre tan lento como sin especulación. ¿Por qué? Esperado: la recarga de pesos cubre solo el modelo objetivo, así que el modelo proponente no se recarga y el modelo objetivo rechaza cada token de propuesta; no aparece ningún error, y los contadores de aceptación lo muestran.
- **Nivel 3:** Las logprobs del trainer difieren de las del servidor en cada token. ¿Es un bug o no? Esperado: una brecha pequeña y estable es normal porque los kernels difieren, 0.005 mediana absoluta con raw logprobs; una brecha creciente significa que los pesos no llegaron, y un offset constante cerca del registro de la masa conservada significa que el servidor devolvió logprobs procesadas bajo top-p mientras el trainer puntuó el vocabulario completo.
- **Nivel 4:** Ordena los pasos de una iteración de RL alrededor de estas rutas. Esperado: pausa o drena la generación, sleep, entrena, wake, luego inicia y termina la actualización de pesos y registra la versión, restablece la caché de prefijos, recarga el modelo proponente si la especulación está encendida, lee los contadores de aceptación, resume; nunca envíes pesos mientras el servidor duerme, porque eso detiene el motor.

## Respuestas incorrectas

- "Expón las rutas de sleep y de pesos en el puerto público." Solo existen en modo de desarrollo, y liberan memoria, reemplazan pesos y corren métodos en cada proceso de trabajo; mantenlas en la red del trainer, ligadas al host local cuando pruebes a mano.
- "Envía los pesos nuevos mientras el servidor duerme para ahorrar tiempo." En 0.31.0 eso hace segfault al engine; el API server se queda arriba y cada solicitud posterior falla, así que despierta siempre antes de que el trainer envíe pesos.
- "Las logprobs del servidor y del trainer deberían coincidir exactamente." Los kernels difieren, así que una brecha pequeña y estable es normal; rastréala cada paso y trata una brecha creciente como señal de que los pesos no llegaron al generador.
- "Un wake de nivel 2 restaura el servidor a su estado antes del sleep." Solo recarga los pesos del modelo objetivo; el modelo proponente especulativo no se recarga y los KV scales calibrados fueron limpiados en algunos checkpoints, así que recarga, restablece la caché y lee la aceptación tras cada wake de nivel 2, y en 0.31.0 una recarga no trae de vuelta los scales.

## Enseñado en

[Use vLLM as an RL rollout engine](../../../manuals/vllm-101/sections/3-9-use-vllm-as-an-rl-rollout-engine.md) lista las rutas, la comprobación de sleep y los problemas conocidos.