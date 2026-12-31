# Índice de figuras

> Cada figura de este manual, en orden, por la afirmación que hace su caption.

Cada fila enlaza a su figura, y la afirmación es el campo `claim:` de cada bloque de figura. Cada número medido en una figura viene de nuestras ejecuciones en un DGX Spark. Las gráficas leen el [summary de esas ejecuciones](manuals/miles-101/capture/gpu/summary/miles-gb10-lab.json) cuando se construye el manual. Los colores siguen la paleta del front matter:

- azul es el entrenador: el actor FSDP, sus pesos y su optimizer
- violeta es el motor de rollout: el servidor SGLang que escribe las respuestas
- verde es datos y rewards: prompts, respuestas, grupos y scores
- ámbar es un paso de ciclo de vida, como una fase de un paso de entrenamiento o una actualización de pesos
- teal es estado durable: checkpoints, logs y los archivos de summary
- rosa es una falla: un motor muerto, un kill por falta de memoria, o un crash
- gris está fuera de Miles: el host, Docker y Ray

```figure-index
```

Sources: the figure blocks of front.md and of every file under sections/; manual.json (palette)