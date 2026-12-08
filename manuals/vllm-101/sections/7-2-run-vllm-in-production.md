# Corre vLLM en producción

> vLLM lanza una versión cada dos semanas, así que fija la imagen y planea arranques en frío y actualizaciones.

Tu servidor debe sobrevivir reinicios y actualizaciones. Al terminar esta sección puedes desplegar un servidor que arranque rápido y actualice con seguridad.

## Fija la imagen

Fija una versión exacta, como `vllm/vllm-openai:v0.31.0`, nunca `latest`. Sale una versión menor nueva cada dos semanas aproximadamente, y cada una cambia valores por defecto o quita flags. Entre 0.30 y 0.32, por ejemplo:

- La versión 0.31 hizo que `--enforce-eager` también se saltara el warmup de los kernels.
- La versión 0.31 renombró un flag de caché de prefijos de Mamba y quitó el modo de tokenizer lento.
- La versión 0.32 dejó de dar soporte a Python 3.10 y cambió los orígenes CORS por defecto de todos los orígenes a ninguno.

El último cambio rompe cualquier client de navegador que llame al servidor directamente. Después de actualizar a 0.32, fija `--allowed-origins` a los orígenes en los que confías.

## Planea el arranque en frío

Un arranque tiene tres partes lentas: la carga de pesos, el compile, y la captura de CUDA graphs. En nuestro DGX Spark, la carga del modelo sola tomó 330 segundos para 57 GiB.

- **Pesos.** Mantenlos en un disco local. Un montaje de red o una descarga fresca hace cada arranque más lento.
- **Compile.** vLLM guarda en caché el código compilado bajo `~/.cache/vllm`. Mantén esa carpeta en un volumen persistente, para que un reinicio la reutilice.
- **Preload.** La versión 0.31 agregó `vllm preload`, que carga y calienta un modelo antes de que el servidor lo necesite.

`vllm bench startup` mide un arranque en frío y uno caliente. Corre una vez por cada imagen nueva.

No medido en nuestro hardware. No hemos cronometrado un arranque caliente con una caché de compile conservada.

## Comprueba la salud antes del tráfico

Usa `/health` para la sonda de liveness. Para readiness, envía una petición corta real, que prueba que el engine puede generar. Dale a ambas sondas un retraso inicial más largo que tu arranque en frío medido.

## Apaga de forma limpia

Envía `SIGTERM` al proceso del servidor, no un kill forzado. Antes del apagado, saca el pod del balanceador de carga para que no lleguen peticiones nuevas. Dale al pod un periodo de gracia al menos tan largo como tu petición más larga. Un kill forzado suelta cada petición activa.

## Cambia las opciones en este orden

Cambia una opción a la vez, y mide después de cada cambio:

1. La memoria: la longitud máxima y la fracción de memoria.
2. La concurrencia: `--max-num-seqs` y el presupuesto de tokens.
3. Los tipos de dato: una caché KV FP8, luego pesos FP8.
4. Las funciones de velocidad: speculative decoding y el nivel de compile.

Cada paso posterior depende de los anteriores. Una función de velocidad medida en un servidor que se queda sin memoria mide la memoria, no la función.

## Lee los avisos de seguridad

El proyecto vLLM publicó docenas de avisos de seguridad en las semanas alrededor de 0.31 y 0.32. Varios tuvieron calificación alta. Muchos vinieron a través de entradas multimodales, y algunos a través de los connectors de transferencia KV. No expongas el servidor a internet sin un gateway enfrente. Usa `--api-key`, como muestra [la página de opciones del servidor](#s-set-the-server-options-every-deployment-needs), y lee los avisos antes de elegir una versión.

```takeaways
- Fija una imagen exacta, y lee los cambios incompatibles antes de cada actualización.
- Mantén los pesos y la caché de compile en almacenamiento local y persistente.
- Usa /health para liveness, una petición real para readiness, y SIGTERM después de drenar el tráfico.
- Lee los avisos de seguridad antes de elegir una versión.
```

Sources: the release notes for v0.30.0, v0.31.0, and v0.32.0, the GitHub security advisories of vllm-project/vllm (2026-09-21 to 2026-10-21), vLLM documentation at v0.31.0 (docs/design/torch_compile.md, docs/serving/online_serving/openai_compatible_server.md), the vLLM source at v0.31.0 (vllm/benchmarks/startup.py), capture/gpu/out-gb10/server-load-vllm.log.
