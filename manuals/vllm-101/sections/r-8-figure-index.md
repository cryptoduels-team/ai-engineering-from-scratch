# Índice de figuras

> Cada figura de este manual, en orden, por la única afirmación que hace su caption.

Cada fila enlaza a su figura. Los números medidos en una figura vienen de [nuestras ejecuciones en las GPUs](manuals/vllm-101/capture/gpu), y cada sección enlaza los archivos que usa. Los colores siguen la paleta de las páginas iniciales:

- el azul es el servidor vLLM: el proceso API server y el engine core
- el violeta es el modelo y su forward pass: kernels, backends de atención, CUDA graphs
- el verde es la caché KV: bloques, el block pool, prefijos en caché
- el color ciruela es el cómputo del modelo: pasos de prefill y decode
- el color oliva es el cliente y la red: HTTP, la API de OpenAI, el cliente de benchmark
- el índigo son los streams y los mensajes entre procesos, y los tokens en streaming
- el ámbar es el ciclo de vida: estados de petición y pasos del scheduler
- el teal es el estado duradero: pesos en disco, memoria del host, KV en offload
- el rosa es una falla: falta de memoria, preemption, aborts, caídas
- el gris está fuera de vLLM: el sistema operativo, otros programas, el driver de GPU

```figure-index
```

Sources: the figure blocks of front.md and of every file under sections/; manual.json (palette)