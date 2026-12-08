# Cómo los KV connectors mueven la caché

> Esta página explica la interfaz del connector y las capas de transferencia.

Algunas configuraciones necesitan la caché KV de una petición en un lugar distinto de la GPU que la calculó. Al terminar esta sección puedes nombrar los trabajos que hace un KV connector, y decir qué compra el prefill desagregado y qué no.

## Por qué mover la caché

Tres configuraciones lo necesitan:

- **Prefill desagregado.** Un servidor calcula el prompt, y otro servidor genera la respuesta. La caché KV debe moverse del primero al segundo.
- **Offloading.** Los bloques que no caben en la GPU van a memoria de CPU o a storage. Vuelven cuando una petición posterior necesita el mismo prefijo.
- **Una caché compartida.** Varios servidores leen prefijos de un solo almacén, así que un prefijo calculado una vez sirve a todos.

## Una interfaz, muchos transportes

vLLM pone estos trabajos detrás de una sola interfaz, el KV connector. El scheduler le pregunta al connector qué bloques de una petición puede cargar desde afuera. Luego cuenta esos tokens como calculados, igual que un acierto de caché de prefijos. El worker le pide al connector cargar o guardar los bloques alrededor de cada forward pass.

En 0.31.0, el repositorio tiene connectors para varios transportes:

| Connector | Con qué mueve la caché |
|---|---|
| NIXL | la biblioteca de transferencia de NVIDIA, sobre RDMA o la red |
| Mooncake | el Mooncake transfer engine |
| LMCache | la biblioteca LMCache, para CPU, disco, y almacenes compartidos |
| Offloading | el offload nativo a memoria de CPU |
| MultiConnector | dos o más connectors juntos |

Fija el connector con `--kv-transfer-config`, que da el nombre del connector, el rol del servidor, y las opciones del transporte. El rol dice si el servidor produce la caché, la consume, o hace ambas cosas.

## Qué compra la desagregación

La documentación de vLLM dice que el prefill desagregado no sube el rendimiento. Da otras dos razones para usarlo. Puedes ajustar el primer token y el stream en servidores separados. También puedes evitar que los prompts largos paren el stream de otros usuarios, lo que controla la cola de la latencia inter-token.

El precio es una transferencia por cada petición, y más máquinas que correr. Si una carga falla, la política por defecto es fallar la petición. Existe una política de recálculo como opción.

## Hacia dónde va

La interfaz del connector es una de las partes más activas del código. En octubre de 2026, el trabajo abierto tenía tres partes. Una era el offload de KV que no depende del tamaño de paralelismo de tensores. Otra era una capa de compresión para los bloques transferidos. La última era un arreglo para bloques liberados durante una lectura remota. Fija la versión cuando construyas sobre un connector, y lee primero sus issues abiertos.

```takeaways
- Un KV connector le permite a vLLM cargar y guardar bloques de caché fuera de la GPU que los calculó.
- El prefill desagregado controla el primer token y el stream por separado, y no sube el rendimiento.
- Fija la versión y lee los issues abiertos antes de construir sobre un connector.
```

Sources: the vLLM source at v0.31.0 (vllm/distributed/kv_transfer/, vllm/config/kv_transfer.py), vLLM documentation at v0.31.0 (docs/features/disagg_prefill.md, docs/features/nixl_connector_usage.md), vLLM issues 61886, 59538, and 61229.