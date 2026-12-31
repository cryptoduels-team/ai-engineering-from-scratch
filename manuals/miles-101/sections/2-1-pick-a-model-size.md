# Elige el tamaño de modelo para una GPU

> El modelo más grande que puedes entrenar en una GPU es aquel cuya copia en el entrenador y copia en el motor caben juntas.

Al terminar esta sección puedes estimar la memoria de una ejecución antes de iniciarlo. También puedes elegir el modelo más grande que cabe.

**Nuestro resultado:** en un GB10 con 128 GB de memoria compartida, Qwen3-1.7B cupo para 4 pasos cortos con respuestas cortadas a 256 tokens. Qwen3-4B no cupo, ni con esas respuestas cortas. No entrenamos 1.7B con la receta de 1,024 tokens.

## Cuenta primero la memoria del entrenador

El entrenador es la parte pesada de una ejecución colocitado. El ajuste fino completo con Adam guarda los pesos del modelo, los gradientes y dos valores del optimizer por cada peso. Con precisión mixta, eso son unos 16 bytes por parámetro, antes de las activaciones. El motor suma encima su propia copia de los pesos y su caché KV.

| Modelo | Estado del entrenador, estimación | Resultado en nuestro GB10 |
|---|---|---|
| Qwen3-0.6B | unos 10 GB | entrena |
| Qwen3-1.7B | unos 27 GB | cabe para 4 pasos con 256 tokens |
| Qwen3-4B | unos 64 GB | Ray lo detuvo en el primer paso con 256 tokens, dos veces |
| Qwen3-8B | unos 128 GB | no probado, más grande que la máquina |

La estimación es un límite inferior. Las activaciones, el motor y el costo del proceso se suman encima. La memoria del nodo que se mide abajo muestra qué tan grande es ese costo.

```figure
id: fig-2-1
kind: chart
title: 1.7B cabe en pasos cortos, y 4B no
claim: El estado del entrenador estimado de un modelo 4B es casi la mitad de la máquina, y ambos runs de 4B tocaron el límite de Ray.
caption: Las barras azules son estimaciones a 16 bytes por parámetro. Las barras rosas son la memoria del nodo que Ray leyó al detener cada run de 4B.
```

## Qué pasó con 4B

Ray detuvo nuestras dos ejecuciones de 4B en la fase de entrenamiento del primer paso, con 115.86 y luego 119.18 GB de 121.69 GB. La segunda ejecución bajó la fracción de memoria del motor de 0.4 a 0.2 y el kill llegó de todos modos. [La sección 2.3](#s-stop-ray-killing-the-job) muestra el mensaje del kill, por qué ocurre en un GB10 y qué cambiar.

## Elige el tamaño

1. Empieza con el modelo más pequeño que pueda resolver tu tarea.
2. Multiplica el conteo de parámetros por 16 bytes. En nuestro GB10 de 128 GB, el límite cayó entre 27 GB y 64 GB de esta estimación. Como primera conjetura, usa la mitad de la memoria de tu GPU.
3. Ejecuta 4 pasos con tu longitud de respuesta real. Lee la memoria del nodo con `free -g` en el host, o en la línea del kill de Ray. En un GB10, `nvidia-smi` no reporta tamaño de memoria.
4. Sube de tamaño solo cuando la ejecución corta deje espacio.

Para entrenar un modelo de 4B o más necesitas más GPUs ([la parte 6](#s-split-rollout-and-training)) o una receta que conserve menos estado del optimizer.

## Entrena un modelo más grande con LoRA

**LoRA:** adaptación de bajo rango. El entrenador congela los pesos del modelo y entrena dos matrices pequeñas junto a algunas capas. Solo esas matrices reciben gradientes y estado del optimizer.

LoRA es la forma habitual de entrenar un modelo cuyo estado completo del entrenador no cabe. En la versión de Miles que ejecutamos, solo el entrenador Megatron lo soporta. El entrenador FSDP de este manual rechaza LoRA al iniciar. Para probarlo:

1. Cambia al entrenador Megatron, como muestra [la sección 6.1](#s-split-rollout-and-training-choose-the-trainer).
2. Agrega `--lora-rank 16`, u otro rango mayor que 0. El rango por defecto, 0, apaga LoRA.
3. Usa un solo adapter. Bajo `--colocate`, Miles entrena un adapter. Varios adapters necesitan un layout separado.

El motor sirve el mismo adapter que actualiza el entrenador. No hemos ejecutado LoRA ni el entrenador Megatron en nuestro GB10, así que no sabemos si un modelo 4B cabe así en 128 GB.

```takeaways
- Estima el estado del entrenador a 16 bytes por parámetro antes de iniciar.
- En un GB10 de 128 GB, planea como máximo 1.7B y pruébalo con tu longitud de respuesta.
- Tras un kill de memoria de Ray, haz el run más pequeño, como muestra la sección 2.3.
- Prueba LoRA con el entrenador Megatron antes de rentar más GPUs para un modelo más grande.
```

Sources: capture/gpu/out-gb10/ray-oom-4b.log; capture/gpu/out-gb10/ray-oom-4b-lowmem.log; capture/gpu/out-gb10/gpu-check.txt; Miles LoRA arguments and LoRA documentation at main 08752a12; capture/gpu/summary/miles-gb10-lab.json (runs.e4-0.6b, runs.e4-1.7b, excluded.e4-4b, excluded.e4-4b-lowmem).