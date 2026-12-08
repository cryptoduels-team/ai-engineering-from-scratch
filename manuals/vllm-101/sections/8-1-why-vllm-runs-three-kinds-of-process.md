# Por qué vLLM corre tres tipos de proceso

> Esta página explica el API server, el engine core, y los workers, y por qué son procesos separados.

`vllm serve` con una GPU arranca tres procesos, y el conteo crece con cada GPU que agregas. Al terminar esta sección puedes nombrar cada proceso, decir qué posee, y predecir el conteo de procesos para una configuración en paralelo.

## Tres trabajos que compiten por una CPU

Un engine de serving hace tres tipos de trabajo. Habla HTTP y convierte texto en tokens y de vuelta. Decide qué peticiones corren en el siguiente paso. Corre el modelo en la GPU.

En un solo proceso de Python, estos trabajos se turnan sobre un solo lock del intérprete. Mientras el servidor tokeniza un prompt largo, el scheduler espera, y la GPU espera al scheduler. En una GPU rápida, un paso de decode toma solo milisegundos. Unos cuantos milisegundos de trabajo de Python entre pasos dejan entonces la GPU inactiva en una gran parte del tiempo.

vLLM le da a cada trabajo su propio proceso:

| Proceso | Qué posee | Cuántos |
|---|---|---|
| API server | HTTP, las rutas de OpenAI, la tokenización, la entrada multimodal, y el stream de vuelta al cliente | uno por defecto, o uno por cada rank de paralelismo de datos |
| Engine core | el scheduler, el manejador de caché KV, y el bucle que envía trabajo a los workers | uno por cada rank de paralelismo de datos |
| GPU worker | los pesos y el forward pass en una GPU | uno por cada GPU, así que el tamaño de tensores por el tamaño de pipeline por cada engine core |

El API server y el engine core intercambian mensajes por sockets de ZeroMQ. El engine core y sus workers comparten colas de memoria. Una configuración en paralelo de datos agrega un proceso más, un coordinador que mantiene los ranks al día.

## Cuenta los procesos

Los documentos de diseño de vLLM dan una fórmula para el conteo. Suma los API servers, los engine cores de paralelismo de datos, y los workers de GPU, más un coordinador para el paralelismo de datos. Un servidor con `-tp 4` corre un API server, un engine core, y cuatro workers, así que seis procesos.

Esto importa cuando algo sale mal. Una caída en un worker aparece en el log del engine core. Un tokenizador lento aparece como un tiempo largo hasta el primer token mientras la GPU está inactiva. Cuando leas un log, encuentra primero qué proceso escribió la línea.

```figure
id: fig-8-1
kind: tree
title: seis procesos para cuatro GPUs
claim: Un servidor con tamaño de paralelismo de tensores 4 corre seis procesos: un API server, un engine core, y cuatro workers de GPU.
caption: Lee de arriba hacia abajo. Cada worker posee una GPU. De los documentos de diseño de vLLM en v0.31.0.
```

## Por qué no hilos

Los hilos en un solo proceso de Python comparten el lock del intérprete, así que no quitarían la espera. Los procesos separados también le permiten a vLLM reiniciar o reemplazar una parte. El repositorio también tiene un front end experimental escrito en Rust. Reemplaza el API server de Python y habla con el mismo engine core por los mismos sockets.

Los procesos separados tienen un costo: cada petición y cada salida se copia a través de una frontera de proceso. La copia es pequeña junto a un paso del modelo, así que el diseño la acepta. Una variable de entorno, `VLLM_ENABLE_V1_MULTIPROCESSING=0`, corre el engine core dentro del proceso del API server en su lugar. La guía de reproducibilidad la usa para runs offline, porque un proceso hace repetible el orden del agendamiento.

```takeaways
- El API server, el engine core, y los workers corren cada uno en su propio proceso.
- Cuenta los procesos como API servers más engine cores más workers de GPU, más un coordinador para el paralelismo de datos.
- Encuentra el proceso que escribió una línea del log antes de leer la línea.
```

Sources: the vLLM source at v0.31.0 (vllm/v1/engine/core.py, vllm/v1/engine/core_client.py, vllm/v1/executor/multiproc_executor.py, vllm/envs.py, rust/README.md), vLLM documentation at v0.31.0 (docs/design/arch_overview.md, docs/usage/reproducibility.md).