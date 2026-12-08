# Sirve muchos ajustes finos con multi-LoRA

> Un modelo base puede servir muchos adaptadores LoRA, y el conteo de adaptadores y el rank fijan el costo.

Tienes muchos ajustes finos de un mismo modelo base. Al terminar esta sección puedes servir adaptadores LoRA por petición desde un solo modelo base.

## Arranca el servidor con LoRA encendido

Un adaptador LoRA es un conjunto pequeño de pesos extra sobre un modelo base. El servidor conserva una copia del modelo base y aplica el adaptador que nombra cada petición. Las peticiones de distintos adaptadores pueden correr en el mismo lote.

```bash
vllm serve Qwen/Qwen3-8B \
  --enable-lora \
  --lora-modules support=/adapters/support legal=/adapters/legal \
  --max-loras 4 --max-lora-rank 64
```

Cada ruta es una carpeta en el formato PEFT que escriben la mayoría de las bibliotecas de entrenamiento. Contiene `adapter_config.json` y los pesos en `adapter_model.safetensors`. vLLM también lee `adapter_model.bin`. Una ruta también puede ser un nombre de repositorio de Hugging Face.

Una petición elige un adaptador por su nombre en el campo `model`:

```bash
curl http://localhost:8000/v1/chat/completions -H "Content-Type: application/json" \
  -d '{"model": "support", "messages": [{"role": "user", "content": "Reset my password"}]}'
```

`/v1/models` lista el modelo base y cada adaptador.

Corrimos esta configuración en la segunda GPU compartida de nuestro nodo L4 el 2026-10-23. Usamos `Qwen/Qwen3-0.6B` y dos adaptadores públicos de rank 8 y rank 64. `/v1/models` listó el modelo base, `support`, y `legal`, y una petición de chat a cada adaptador regresó HTTP 200.

## Dimensiona los tres límites

| Flag | Valor por defecto | Qué topa |
|---|---|---|
| `--max-loras` | 1 | adaptadores que pueden correr en un lote en la GPU |
| `--max-lora-rank` | 16 | el rank de adaptador más grande que el servidor acepta |
| `--max-cpu-loras` | sin fijar | adaptadores guardados en memoria de CPU, listos para cargar |

El valor por defecto de un adaptador por lote es bajo para un servidor con muchos adaptadores. Las peticiones de un segundo adaptador esperan hasta que el lote del primer adaptador termina. Sube `--max-loras` al número de adaptadores que están ocupados al mismo tiempo.

Fija `--max-lora-rank` al rank más grande de tus adaptadores, no más alto. La documentación de vLLM aconseja contra un valor por defecto grande como 256, porque el servidor reserva memoria para el rank más grande.

## Carga adaptadores mientras el servidor corre

Para agregar un adaptador sin reiniciar, arranca el servidor con `VLLM_ALLOW_RUNTIME_LORA_UPDATING=True`. Luego haz una llamada POST a `/v1/load_lora_adapter` con el nombre y la ruta, y a `/v1/unload_lora_adapter` para quitarlo. Enciende esto solo cuando confíes en cada llamador del servidor, porque la ruta carga archivos desde una ruta que da el llamador.

## Sepa qué cambia LoRA en otras partes

- **Caché de prefijos.** El adaptador es parte de cada clave de bloque. Dos adaptadores nunca comparten bloques en caché, ni siquiera para el mismo prompt.
- **CUDA graphs.** vLLM captura graphs separados para lotes con un adaptador. Más adaptadores y más tamaños de graph agregan tiempo de arranque y memoria.
- **Nombres.** Desde 0.31, un adaptador no puede tener el nombre de un modelo servido.

Sin medir en nuestro hardware. No hemos medido el costo del conteo de adaptadores ni del rank en la L4 ni en la GB10.

```takeaways
- Un modelo base sirve muchos adaptadores, y una petición elige uno por nombre.
- Sube --max-loras al número de adaptadores ocupados, y fija el límite de rank a tu rank más grande.
- Dos adaptadores nunca comparten bloques de caché de prefijos.
```

Sources: the vLLM source at v0.31.0 (vllm/config/lora.py, vllm/lora/lora_model.py, vllm/lora/peft_helper.py, vllm/lora/utils.py, vllm/v1/core/kv_cache_utils.py), vLLM documentation at v0.31.0 (docs/features/lora.md), the release notes for v0.31.0, capture/gpu/out-l4/livecheck-2026-10-23.txt.