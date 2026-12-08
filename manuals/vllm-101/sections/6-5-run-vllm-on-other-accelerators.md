# Corre vLLM en otros aceleradores

> vLLM soporta otros aceleradores a través de plugins, y cada plugin sigue su propio release.

Tu hardware no es una GPU NVIDIA. Al terminar esta sección puedes encontrar el plugin para tu hardware y su versión.

## Sepa qué viene incorporado y qué es un plugin

vLLM 0.31.0 tiene soporte incorporado para GPUs NVIDIA, GPUs AMD a través de ROCm, GPUs Intel, y CPUs. Otro hardware corre a través de un plugin. Un plugin es un paquete Python separado que registra una plataforma en vLLM cuando se instala. Instálalo junto a vLLM, y vLLM lo encuentra.

El diseño de plugins viene de un RFC de diciembre de 2024. Desde entonces, varios backends que vivían dentro de vLLM se movieron afuera a plugins.

## Encuentra tu plugin

| Hardware | Plugin | Cómo sigue a vLLM |
|---|---|---|
| Google TPU | `tpu-inference`, que se está moviendo al nombre `vllm-jax` | un release por cada release de vLLM, con su propia imagen |
| Huawei Ascend NPU | `vllm-ascend` | candidatos a release para versiones recientes de vLLM, y releases finales cada unos tres meses |
| Intel Gaudi | `vllm-gaudi` | releases basados en una versión nombrada de vLLM |
| AWS Trainium e Inferentia | `vllm-neuron` | releases que nombran la versión de vLLM sobre la que se construyen |
| IBM Spyre | `sendnn-inference` | sus propios números de versión |
| GPU de Apple silicon | `vllm-metal`, un plugin de la comunidad sobre MLX | sus propios releases |

## Comprueba la versión antes de planear

Un plugin suele soportar un vLLM más viejo que el release más nuevo. En octubre de 2026, el release final más nuevo de `vllm-ascend` apuntaba a vLLM 0.23.0, mientras vLLM mismo estaba en 0.32.0. El plugin de TPU tuvo un release para vLLM 0.31.0 a pocos días de este.

Antes de planear una función en tu hardware:

1. Encuentra el release más nuevo del plugin, y lee la versión de vLLM a la que apunta.
2. Lee la documentación de esa versión de vLLM, no la más nueva.
3. Revisa la tabla de funciones del plugin. Algunas funciones del path de CUDA, como algunos formatos de cuantización y backends de atención, no tienen versión en otro hardware.

Sin medir en nuestro hardware. Solo corrimos GPUs NVIDIA.

```takeaways
- Otro hardware corre vLLM a través de un paquete plugin junto a vLLM.
- Un plugin puede quedar varios releases por detrás del vLLM más nuevo, así que lee la versión a la que apunta.
- Usa la documentación de esa versión de vLLM, no la más nueva.
```

Sources: the vLLM source at v0.31.0 (vllm/platforms/, vllm/plugins/), vLLM documentation at v0.31.0 (docs/design/plugin_system.md, docs/getting_started/installation/), vLLM RFC 11162 (Hardware pluggable, December 2024), the release pages of tpu-inference, vllm-ascend, vllm-gaudi, vllm-neuron, sendnn-inference, and vllm-metal (accessed 2026-10-21).