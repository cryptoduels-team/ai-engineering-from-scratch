# Notas de laboratorio

> La máquina, la imagen, las semillas y la regla térmica detrás de cada número medido de este manual.

Esta página es de referencia. Lista cómo se hizo cada número del manual, para que puedas repetir la ejecución o juzgar el resultado.

## Máquina e imagen

| Ítem | Valor |
|---|---|
| Máquina | NVIDIA DGX Spark, una GPU GB10, 128 GB de memoria unificada |
| Memoria que reportó Ray | 121.69 GB |
| Imagen | `radixark/miles@sha256:c64fa344e3a86715f03c0a1b6a422c474e0035355591a2f6da87bf52a74c52da`, arm64 |
| Miles en la imagen | main `08752a1283`, 2026-10-15 |
| SGLang en la imagen | `0.5.22.dev46+g7b6993a` |
| Modelo | `Qwen/Qwen3-0.6B`, salvo que el nombre de la ejecución dé otro tamaño |
| Datos | prompts de GSM8K con un reward math binario |

## Configuraciones de la ejecución por defecto

Cada ejecución usó estas configuraciones salvo que su nombre diga otra cosa:

| Ajuste | Valor |
|---|---|
| Prompts por paso | 32 (`--rollout-batch-size`) |
| Respuestas por prompt | 8 (`--n-samples-per-prompt`) |
| Muestras por paso de optimizer | 256 (`--global-batch-size`) |
| Límite de respuesta | 1,024 tokens |
| Temperatura | 1 |
| Learning rate | 1e-6, constante |
| Entrenador | FSDP en una GPU, colocitado con el motor |
| Fracción de memoria del motor | 0.4 |
| Bucket de actualización de pesos | 536870912 bytes, 512 MiB |

## Runs

| Run | Pasos | Semilla | Qué cambió |
|---|---|---|---|
| plain | 12 | por defecto | nada, antes del guard de calor |
| plain-48 | 48 | por defecto | nada, antes del guard de calor |
| plain-48-s2, plain-48-s3 | 48 | 2, 3 | nada |
| e6a-base | 12 | 1 | nada |
| e6b, e6c, e6d | 12 | 1 | inferencia determinista en Triton, FlashInfer, y Triton de nuevo |
| e11-topp-topk | 12 | 1 | top-p 0.95 y top-k 64 |
| e3b, e3c, e3d | 12 | 1 | offload solo de la caché KV, mantener el motor cargado con fracción de memoria 0.25, mantener el entrenador cargado |
| e4-0.6b, e4-1.7b | 4 | 1 | respuestas cortadas a 256 tokens, tamaño de modelo |
| e2-n4, e2-n16 | 24 | 1 | 4 y 16 respuestas por prompt |
| e3e, e3f | 12 | 1 | un par del mismo día con fracción de memoria 0.25, offload por defecto y el motor mantenido cargado |
| e2b-dapo-filter | 12 | 1 | el filtro de varianza cero de DAPO, con lotes de 48 prompts |

Cuatro ejecuciones fallaron y quedan fuera de cada tabla. Son dos ejecuciones true on-policy que se detuvieron al iniciar, y dos ejecuciones de Qwen3-4B que Ray detuvo. Nuestra cola de ejecuciones dio a cada ejecución un límite de tiempo. Detuvo el contenedor cuando llegó el límite. Las ejecuciones e2-n16 y e2b-dapo-filter habían terminado todos sus pasos y se estaban apagando en ese momento. El resumen los marca como parciales.

## El guard de calor

El GB10 se calienta bajo carga sostenida, así que un script pausa el contenedor de Miles cuando la GPU llega a 84 C. Reanuda el contenedor cuando la GPU está en 74 C o menos tras al menos 45 segundos, o tras 120 segundos como máximo. En su primer día los límites fueron 80 C y 68 C, y cambiaron a 84 C y 74 C esa mañana. Cuando el guard se detiene, reanuda primero un contenedor pausado, así ninguna ejecución queda pausado.

El log de pausas guarda 1,005 pausas, cada una con su reanudación, hasta 2026-10-22.

## La regla de tiempo

Una pausa agrega wall-clock time a la fase en la que cae. Así que todo tiempo de este manual viene de pasos que ninguna pausa tocó, con una excepción. La ejecución del filtro DAPO de la sección 3.2 no tuvo ningún paso limpio. Así que sus tiempos de rollout le restan el tiempo de pausa a cada paso en su lugar:

- **Tiempos de rollout:** la ventana de rollout termina en el timestamp de la línea de métricas de rollout y dura `perf/rollout_time`. Un paso cuenta cuando esa ventana no se solapa con ninguna pausa.
- **Tiempos de paso completo:** la ventana termina en el timestamp de la línea de métricas del entrenador y dura `perf/step_time`. Un paso cuenta cuando esa ventana no se solapa con ninguna pausa.

El archivo de resumen guarda ambas medianas, todos los pasos y pasos limpios, con el número de pasos limpios junto a cada una. Bajo el guard de calor, pocos pasos completos escapan una pausa. Así que los tiempos de paso completo de este manual vienen de `plain` y `plain-48`. Ambos corrieron antes de agregar el guard de calor, así que ninguna pausa pudo tocarlos. `plain-48` terminó a las 00:11 del 2026-10-18, y el guard registró su primera pausa a las 10:57 de ese día.

## Comprueba las salidas guardadas

El kit de captura comprueba las salidas guardadas sin una GPU. Reproduce la regla del watchdog sobre los tiempos de error guardados de la ejecución de 16 respuestas. También marca las pausas de nuevo desde el log de pausas, y recalcula cada mediana desde los pasos guardados. Los logs crudos de las ejecuciones se quedan en el GB10. Con esos logs, el kit también puede reconstruir el resumen y compararlo con el guardado.

## Compara los mismos pasos

Una mediana sobre pasos limpios aún puede engañar. La configuración por defecto dio un rollout de 47.5 s en `plain-48` y 59.1 s en los 6 pasos limpios de `e6a-base`. Sobre los mismos 6 números de paso, `plain-48` tomó 60.9 s. El tiempo de rollout sigue la longitud de respuesta, así que compara tiempos sobre los mismos números de paso.

## Resultados de una ejecución {#s-ref-lab-notes-results-from-one-run}

Estos números se apoyan en una ejecución, y cada página que los usa lo dice:

- El tiempo de rollout con el motor mantenido cargado, en la sección 2.2. Un par del mismo día dio 1 a 3 por ciento en una semilla.
- El costo de la inferencia determinista, en la sección 4.5.
- Los tamaños de grupo de 4 y 16 respuestas, en la sección 3.1.
- El reward y el costo de rollout del filtro DAPO, en la sección 3.2. Sus tiempos de rollout le restan el tiempo de pausa, porque ningún paso fue limpio.


## Por qué no se sostiene el primer par de offload

Nuestro primer par comparó `e6a-base` con `e3c`. Mostró una mediana de rollout limpia de 59.1 s para el por defecto y 52.0 s con el motor mantenido cargado. Eso es una ganancia de 12 por ciento. Las dos ejecuciones también usaron fracciones de memoria del motor distintas, 0.4 y 0.25, y sus pasos limpios fueron pasos distintos.

El paso 10 fue limpio en ambas ejecuciones. El motor mantenido cargado tomó 46.7 s con respuestas de 599 tokens. El por defecto tomó 56.3 s con respuestas de 695 tokens. El tiempo de rollout sigue la longitud de respuesta, así que las respuestas más cortas explican la mayor parte de esa brecha. El par del mismo día `e3e` y `e3f` cambió entonces solo la configuración de offload, y dio 1 a 3 por ciento.

Sources: capture/gpu/heat-guard.sh; capture/run.py; capture/gpu/watchdog_replay.py; capture/gpu/out-gb10/image-identity.txt; capture/gpu/miles_grpo.py; capture/gpu/summarize_miles.py; capture/gpu/summary/miles-gb10-lab.json; capture/gpu/out-gb10/thermostat.log; capture/gpu/out-gb10/unpaused-timing.txt; capture/gpu/out-gb10/ray-oom-4b.log.