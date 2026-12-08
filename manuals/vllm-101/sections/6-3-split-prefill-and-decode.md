# Separa prefill y decode

> Los servidores de prefill y decode separados solo pagan cuando los prompts largos dañan el stream de los demás usuarios.

Los prompts largos ralentizan el stream para todos los usuarios. Al terminar esta sección puedes decidir cuándo paga el serving disagregado.

## Conoce el problema que resuelve

En un solo servidor, un prompt largo comparte cada paso con los streams activos. Mientras calcula, cada stream espera un poco más su siguiente token. Con muchos prompts largos, las peores brechas entre tokens crecen para todos.

El serving disagregado corre dos clases de servidor. Un servidor de prefill calcula el prompt y construye su caché KV. Un servidor de decode recibe esa caché y genera la respuesta. Así los prompts largos nunca comparten un paso con un stream.

## Conoce lo que no resuelve

La documentación de vLLM dice que el prefill disagregado no sube el rendimiento. Te da control sobre el primer token y el stream como dos números separados, y controla la cola de la latencia entre tokens. Cuesta una transferencia de la caché KV por cada petición, y más servidores que correr.

Incluso para la cola, la ganancia es una condición, no un defecto. El paper "Revisiting Disaggregated Large Language Model Serving for Performance and Energy Implications" comparó servidores separados con servidores que corren las dos etapas. Encontró que la ganancia no está garantizada y depende de la carga de peticiones y del camino que mueve la caché KV. Nosotros no medimos esto.

Escógelo cuando el percentil 99 de la latencia entre tokens importe y los prompts largos la causen. No lo escojas para atender más usuarios con las mismas GPUs. Antes de dejarlo, compáralo con las mismas GPUs corriendo como servidores normales, con tu carga real.

## Configúralo

Cada servidor recibe un KV connector y un rol en `--kv-transfer-config`. El connector NIXL es la opción común. Necesita la librería NIXL, que el wheel de vLLM no instala. Instálala primero en el mismo entorno que vLLM. Los requirements de vLLM en 0.31.0 fijan la versión 1.4.1:

```bash
uv pip install nixl==1.4.1
```

El servidor de prefill produce la caché, y el servidor de decode la consume. En un host con dos GPUs, dale a cada servidor su propia GPU, su propio puerto, y su propio puerto de side channel de NIXL:

```bash
CUDA_VISIBLE_DEVICES=0 VLLM_NIXL_SIDE_CHANNEL_PORT=5600 \
vllm serve Qwen/Qwen3-8B --port 8100 \
  --kv-transfer-config '{"kv_connector": "NixlConnector", "kv_role": "kv_producer"}'
```

```bash
CUDA_VISIBLE_DEVICES=1 VLLM_NIXL_SIDE_CHANNEL_PORT=5601 \
vllm serve Qwen/Qwen3-8B --port 8200 \
  --kv-transfer-config '{"kv_connector": "NixlConnector", "kv_role": "kv_consumer"}'
```

Cada servidor escribe `Creating v1 connector with name: NixlConnector` e `Initializing NIXL wrapper` en su log de arranque. Si el log muestra `NIXL is not available`, la librería falta en el entorno.

Luego pon un router enfrente. Por cada petición, el router envía la petición primero al servidor de prefill y lee los parámetros de transferencia KV desde su respuesta. Luego envía la petición al servidor de decode con esos parámetros, para que el servidor de decode pueda cargar la caché. El repositorio de vLLM tiene scripts de ejemplo y un proxy para este setup. Su propia CI lo prueba en pares de GPUs L4.

Si falla una transferencia de caché, la política por defecto falla la petición. El campo `kv_load_failure_policy` puesto en `recompute` calcula el prompt de nuevo en el servidor de decode en su lugar.

No medido en nuestro hardware. No hemos corrido serving disagregado con vLLM en dos L4.

```figure
id: fig-6-3
kind: flow
title: prefill y decode en dos servidores
claim: Un servidor de prefill calcula el prompt, y un KV connector copia su caché a un servidor de decode que escribe los tokens.
caption: Las flechas teal mueven la caché KV. La flecha punteada es el stream de tokens. De la documentación de vLLM en 0.31.0.
```

## Dimensiona los dos lados

La razón de servidores de prefill a servidores de decode depende de las longitudes de tus prompts y respuestas. Los prompts largos con respuestas cortas necesitan más capacidad de prefill. Los prompts cortos con respuestas largas necesitan más capacidad de decode. Mide el primer token y el stream en cada lado, y mueve un servidor a la vez.

```takeaways
- Separa prefill y decode para proteger el stream de los prompts largos, no para subir el rendimiento.
- Cada servidor necesita un KV connector y un rol, y un router envía cada petición a los dos.
- Fija la política de fallo, porque la política por defecto falla la petición.
- Compáralo con servidores normales en las mismas GPUs, con tu carga real, antes de dejarlo.
```

Sources: vLLM documentation at v0.31.0 (docs/features/disagg_prefill.md, docs/features/nixl_connector_usage.md), the vLLM source at v0.31.0 (vllm/config/kv_transfer.py, vllm/distributed/kv_transfer/), the vLLM CI configuration at v0.31.0 (.buildkite), Revisiting Disaggregated Large Language Model Serving for Performance and Energy Implications (arXiv 2601.08833), requirements/kv_connectors.txt at v0.31.0, the vLLM source at v0.31.0 (vllm/distributed/kv_transfer/kv_connector/factory.py, vllm/distributed/kv_transfer/kv_connector/v1/nixl/base_worker.py).
