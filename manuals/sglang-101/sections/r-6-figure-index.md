# Índice de figuras

> Cada figura de este manual, en orden, por la única afirmación que hace su caption.

Cada fila enlaza a su figura, y la afirmación es el campo `claim:` de cada bloque figure. Los números medidos en una figura vienen de nuestras ejecuciones [en el Mac](manuals/sglang-101/capture/out) o [en las GPUs](manuals/sglang-101/capture/gpu). Cada sección enlaza los archivos que usa. Los números de un reporte de campo nombran el reporte. Los colores siguen la paleta de las páginas iniciales:

- el azul es el proceso servidor de SGLang: el gestor del tokenizador, el scheduler, y el gestor del detokenizador
- el violeta es el modelo y su forward pass: kernels, backends de atención, y CUDA graphs
- el verde es la caché KV: slots del pool, nodos del árbol radix, y tokens en caché
- el color ciruela es el cómputo del modelo: pasos de prefill y decode
- el color oliva es el cliente y la red
- el índigo son los streams y los mensajes
- el ámbar es un estado de ciclo de vida, como un estado de petición o una fase del scheduler
- el teal es el estado duradero: memoria del host, niveles de storage, y pesos en disco
- el rosa es una falla: quedarse sin memoria, una retracción, un abort, o una caída
- el gris está fuera de SGLang: el sistema operativo, otros programas, y el driver de GPU

```figure-index
```

Sources: the figure blocks of front.md and of every file under sections/; manual.json (palette)