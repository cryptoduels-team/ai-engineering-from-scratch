# Usa vLLM como engine de rollouts de RL

> Un trainer de RL toma prestado el servidor entre pasos, y vLLM le da rutas para dormir, despertar, y cargar pesos nuevos.

Tu trainer de RL debe generar rollouts y luego actualizar los pesos. Al terminar esta sección puedes nombrar las rutas de control que llama un framework de RL.

## El loop

Un paso de RL tiene dos mitades. La mitad de rollout genera respuestas con los pesos actuales. La mitad de entrenamiento calcula una pérdida y actualiza los pesos. Luego el generador necesita los pesos nuevos antes del siguiente rollout.

En un mismo conjunto de GPUs, las dos mitades se turnan en la misma memoria. El generador debe devolver su memoria durante el entrenamiento y tomarla de nuevo después. El servidor vLLM provee las piezas para esto, y muchos frameworks de RL las llaman. La documentación de vLLM lista verl, OpenRLHF, TRL, NeMo-RL, SkyRL, Prime-RL, y otros entre sus usuarios.

## Las piezas

Las rutas de abajo existen solo cuando arrancas el servidor con `VLLM_SERVER_DEV_MODE=1`. Liberan memoria, reemplazan pesos, y corren métodos en cada worker. Nunca expongas un servidor en este modo fuera de la red del trainer.

**Sleep mode.** Arranca el servidor con `--enable-sleep-mode`. Una llamada a `/sleep` libera memoria de GPU, y `/wake_up` la recupera. En el nivel más profundo de sus dos niveles, el sleep suelta los pesos también. Eso calza con un paso donde el trainer envía pesos nuevos de todos modos. `--sleep-preserve-parameter-names` conserva los pesos congelados en la GPU, así que no se mueven cada paso.

**Pause y resume.** `/pause` detiene la generación nueva, y `/resume` la reanuda. Una pausa puede abortar las peticiones activas, esperarlas, o conservarlas.

**Actualizaciones de pesos.** El trainer inicia una transferencia con `/init_weight_transfer_engine`, luego llama a `/start_weight_update`, envía los pesos, y llama a `/finish_weight_update`. La transferencia puede correr sobre NCCL entre GPUs o a través de handles de memoria CUDA en una sola máquina. `/update_weight_version` registra qué versión usan los siguientes rollouts.

**Llamadas colectivas.** `/collective_rpc` corre un método en cada worker. Los frameworks lo usan para setup que vLLM no cubre.

**Lanzamiento externo.** Con `--distributed-executor-backend external_launcher`, un launcher como `torchrun` arranca los workers de vLLM dentro de los procesos del trainer. Algunos frameworks colocados usan este camino.

## Prueba sleep y wake a mano

Arranca un servidor en modo desarrollo con sleep mode encendido. `--host 127.0.0.1` mantiene las rutas de control en tu propia máquina:

```bash
VLLM_SERVER_DEV_MODE=1 vllm serve Qwen/Qwen3-8B --enable-sleep-mode --host 127.0.0.1 2>&1 | tee server.log
```

En un segundo terminal, envía el servidor a dormir, compruébalo, y despiértalo:

```bash
curl -X POST 'http://localhost:8000/sleep?level=1'
curl http://localhost:8000/is_sleeping
curl -X POST 'http://localhost:8000/wake_up'
curl http://localhost:8000/is_sleeping
```

Las dos rutas POST devuelven HTTP 200 con un cuerpo vacío. La primera llamada a `/is_sleeping` devuelve `{"is_sleeping":true}`, y la segunda devuelve `{"is_sleeping":false}`. Corre `nvidia-smi` entre las llamadas para ver caer la memoria de GPU durante el sleep y subir después del wake.

Corrimos estas llamadas en nivel 1 con el pequeño Qwen3-0.6B en una L4. Cada POST devolvió 200 con un cuerpo vacío, y el sleep tomó 1.9 s. La memoria de GPU cayó de 14,861 MiB a 4,245 MiB y volvió después del wake. La línea del log `Sleep mode freed 10.37 GiB memory` confirma el sleep.

## Conoce los problemas de sleep mode en 0.31.0

Tres problemas con sleep mode se conocen en 0.31.0. Nosotros no los reproducimos:

- **Un wake de nivel 2 no recarga un draft especulativo.** El issue 52479 reporta que la recarga de pesos cubre solo el target model. El target model entonces rechaza cada token de draft, así que el decode cae a una velocidad cercana a la de sin especulación. La salida sigue correcta, y no aparece ningún error. El issue está abierto.
- **Un sleep de nivel 2 borra KV scales calibrados.** En checkpoints compressed-tensors con una caché KV FP8, la primera petición después de recargar los pesos devolvió logprobs NaN. También devolvió un primer token equivocado. La versión 0.32.0 lo arregla.
- **Una actualización de pesos durante el sleep detiene el engine.** El issue 57853 reporta un segfault cuando el trainer envía pesos después de `/sleep` y antes de `/wake_up`. El API server se queda arriba, y cada petición posterior falla. El issue está abierto.

Así que después de cada wake de nivel 2, recarga los pesos, reinicia la caché de prefijos, y lee los contadores de acceptance especulativa. Despierta siempre el servidor antes de que el trainer envíe pesos.

## Comprueba los logprobs de los rollouts

El trainer a menudo compara los logprobs que devolvió vLLM con los logprobs que calcula él mismo. Los dos nunca coinciden exactamente, porque los kernels difieren. Una brecha pequeña y estable es normal. Una brecha que crece significa que los pesos no llegaron al generador. Rastrea la brecha en cada paso. [La página de reproducibilidad](#s-get-reproducible-outputs) explica por qué los mismos pesos aún dan números diferentes.

Antes de leer la brecha, comprueba qué logprob devuelve vLLM. Con top-p o top-k, los dos valores difieren en la mayoría de los tokens.

**Modo de logprobs:** la opción de servidor `--logprobs-mode`, que escoge el valor que vLLM devuelve por cada token. El valor por defecto es `raw_logprobs`, el logprob sobre el vocabulario completo. `processed_logprobs` da el logprob después de que las opciones de muestreo cambian la distribución. Dos modos más, `raw_logits` y `processed_logits`, devuelven logits.

Comprobamos ambos modos de logprob en la segunda GPU de nuestro nodo L4 el 2026-10-23. Usamos `Qwen/Qwen3-0.6B` en BF16, 16 prompts de 48 tokens, temperature 1, y top-p 0.9. Un pase de Transformers en float32 sobre los mismos tokens dio la referencia. Esa GPU se comparte y no tiene clock lock, pero el clock no cambia estos valores.

```listing
title: logprob devuelto menos la referencia del vocabulario completo
source: capture/gpu/out-l4/logprobs-top-p.txt
lang: text
note: Las dos filas de vLLM. Las filas de SGLang están cortadas.
---
engine and mode                                  returned minus reference, median   median absolute
vLLM --logprobs-mode raw_logprobs                0.0000                             0.005
vLLM --logprobs-mode processed_logprobs          +0.0527
```

- `raw_logprobs` igualó el logprob del vocabulario completo, con una brecha absoluta mediana de 0.005 por los kernels.
- `processed_logprobs` fue más alto en menos el log de la masa de probabilidad que top-p conservó. El residual contra esa fórmula tuvo una mediana de 8e-9.
- Con top-p 0.9, la masa conservada estuvo por debajo de 0.99 en la mayoría de los tokens muestreados. El desplazamiento mediano fue de unos 0.053.

Así que compara `raw_logprobs` con un trainer que puntúa sobre el vocabulario completo. Compara `processed_logprobs` solo con un trainer que puntúa sobre el mismo conjunto conservado.

No medido en nuestro hardware. Corrimos solo esa comprobación de nivel 1 y la comprobación de logprob, ambas con modelos pequeños. No hemos cronometrado un sleep de nivel 2 ni una actualización de pesos. Nuestro manual Miles 101 mide el mismo loop con SGLang como generador.

```takeaways
- Sleep libera memoria de GPU para el entrenamiento, y wake la recupera.
- Una actualización de pesos es una transferencia que el trainer inicia y termina. Va a través de las rutas del servidor.
- Rastrea la brecha entre los logprobs del generador y del trainer en cada paso.
- Iguala --logprobs-mode a la forma en que tu trainer puntúa los tokens.
- En 0.31.0, lee la acceptance del draft después de un wake de nivel 2. Despierta antes de una actualización de pesos.
```

Sources: the vLLM source at v0.31.0 (vllm/config/model.py, vllm/config/parallel.py, vllm/entrypoints/serve/dev/sleep/api_router.py, vllm/entrypoints/serve/dev/rlhf/api_router.py, vllm/entrypoints/serve/dev/rpc/api_router.py, vllm/distributed/weight_transfer/base.py, vllm/distributed/weight_transfer/factory.py, vllm/distributed/weight_transfer/nccl_engine.py, vllm/distributed/weight_transfer/ipc_engine.py), vLLM documentation at v0.31.0 (docs/training/rlhf.md, docs/training/async_rl.md, docs/features/sleep_mode.md, docs/training/weight_transfer/), the release notes for v0.31.0 and v0.32.0, vLLM issues 52479 and 57853, the release notes for v0.32.0 (level 2 sleep and calibrated KV scales), capture/gpu/out-l4/livecheck-2026-10-22.txt, capture/gpu/out-l4/logprobs-top-p.txt.
