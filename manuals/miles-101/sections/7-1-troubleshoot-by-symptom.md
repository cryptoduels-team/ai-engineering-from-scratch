# Soluciona problemas por síntoma

> Empieza por lo que ves, y cada entrada da la causa probable, la comprobación y la corrección.

Las primeras seis entradas son problemas que encontramos en un GB10: cinco síntomas de ejecuciones fallidas y un efecto de tiempo del calor. La séptima usa nuestras ejecuciones correctas como referencia. La octava viene del código fuente y la documentación de Miles y SGLang. Las demás vienen de reportes en el rastreador de issues de Miles. No hemos reproducido la octava ni las demás.

Al terminar esta sección puedes encontrar la causa de una ejecución fallida o equivocado a partir de su primer síntoma.

```figure
id: fig-7-1
kind: decision
title: Empieza por lo que ves
claim: Cada uno de los cinco síntomas que tuvimos tiene una primera comprobación y una corrección.
caption: Cinco de los síntomas de nuestros runs. Las entradas de abajo también cubren un run que se queda colgado por un módulo de reward faltante. Agregan una comprobación contra runs sanos, una entrada de la documentación, y cinco de reportes de issues.
```

## La GPU está ociosa y el log sigue creciendo

- **Causa:** el motor de rollout murió, y el entrenador le sigue enviando peticiones.
- **Comprobación:** cuenta `503 Service Unavailable` en cada uno de los últimos minutos del log. Nuestra ejecución fallida escribió más de 2,600 en cada minuto completo durante una hora. Una ejecución correcta con 16 respuestas por prompt escribió ráfagas cortas de hasta un minuto, luego ninguna.
- **Corrección:** detén la ejecución, luego lee las líneas del motor por encima del primer error 503. Inicia cada ejecución sin supervisión con el watchdog de [la sección 1.2](#s-add-a-watchdog).

## La ejecución se queda colgado después de un error de importación de reward

- **Causa:** Miles no puede importar el módulo que nombra `--custom-rm-path`, usualmente porque `PYTHONPATH` no llega a la carpeta de laboratorio.
- **Comprobación:** busca `ModuleNotFoundError` con el nombre de tu módulo de reward en el log. No le sigue ninguna línea `rollout 0`.
- **Corrección:** la ejecución no se detiene solo, y el watchdog no lo detiene, porque el motor escribe solo unos pocos errores 503. En nuestra prueba el trabajo siguió activo dos horas. Detén el contenedor, corrige `PYTHONPATH` como en [la sección 3.5](#s-write-a-custom-reward), y vuelve a iniciar la ejecución.

## El motor se detiene al iniciar con un error de FlashAttention 3

- **Causa:** la ejecución pidió FlashAttention 3, usualmente a través del modo true on-policy, en una GPU fuera de su rango.
- **Comprobación:** busca `FlashAttention v3 Backend requires SM>=80 and SM<=90` en el log del motor.
- **Corrección:** en una GPU que no sea Hopper, deja el modo true on-policy y usa el backend por defecto. [La sección 4.6](#s-know-the-true-on-policy-limits) explica el límite.

## El trabajo se detiene con un Ray OutOfMemoryError

- **Causa:** en memoria unificada, Ray lee una memoria para todo el nodo, y el nodo está cerca de llenarse. Ray detiene un worker por encima de su umbral.
- **Comprobación:** la línea `Memory on the node ... was 115.86GB / 121.69GB` o similar, y ningún error de CUDA out-of-memory.
- **Corrección:** usa un modelo más pequeño o menos trabajo por paso, y deja el umbral de Ray en su defecto. Una fracción de memoria del motor más baja no ayudó a nuestra ejecución 4B. [La sección 2.3](#s-stop-ray-killing-the-job) tiene los detalles.

## El entrenador rechaza la attention implementation

- **Causa:** un nombre de attention del entrenador que la librería transformers instalada no acepta, como `triton`.
- **Comprobación:** un `ValueError` que lista las attention implementations que transformers acepta.
- **Corrección:** elige uno de esa lista. En nuestro GB10 dejamos el ajuste del entrenador en su valor por defecto.

## Los tiempos de paso cambian de ejecución a run

- **Causa:** pausas térmicas o un clock más bajo en una GPU caliente. Esperamos que las muestras y los rewards se mantengan iguales, pero no lo hemos probado.
- **Comprobación:** el log de pausas del guard de calor de [la sección 1.2](#s-add-a-watchdog-guard-the-gpu-heat), y el clock de la GPU durante la ejecución.
- **Corrección:** cronometra solo pasos sin pausa, y compara tiempos solo dentro de una sesión. [La sección 5.3](#s-repeat-a-run) da la regla.

## La brecha en el paso 0 está muy por encima de tu rango

- **Causa:** el motor y el entrenador no parten de los mismos pesos, o leen los mismos pesos en formatos distintos.
- **Comprobación:** compara `train/train_rollout_logprob_abs_diff` en el paso 0 con tus ejecuciones correctas. Los nuestros fueron 0.0148 a 0.0157 para Qwen3-0.6B.
- **Corrección:** detén la ejecución antes de que entrene con números equivocados. Revisa las rutas de checkpoint de los dos lados.

## El motor se queda sin memoria al iniciar

- **Causa:** `--sglang-mem-fraction-static` no le cabe a la GPU. Con `--colocate`, el entrenador ya puede tener memoria de GPU cuando arranca el motor. Una fracción muy alta no deja espacio para activaciones y CUDA graphs. Una fracción muy baja no deja espacio para la caché KV.
- **Comprobación:** un error de CUDA out-of-memory en las líneas del motor durante el arranque o en el primer batch, y ningún `Ray OutOfMemoryError`. Una fracción muy baja no siempre detiene el motor. Lee `#tokens` en la línea `KV Cache is allocated`. En nuestra comprobación con 0.02, el motor arrancó con 3,082 tokens, y el primer rollout tomó 386 s contra 61 s con 0.25.
- **Corrección:** baja la fracción para el primer caso, o súbela para el segundo, de 0.05 o 0.1 a la vez. La documentación de Miles pide 0.8 o menos con `--colocate`. Nuestras ejecuciones usaron 0.4. [SGLang 101, sección 3.2](https://aiengineeringfromscratch.com/manual-sglang-101.html#s-mem-fraction-static-and-startup-sizing) explica cómo el motor divide su memoria.

## Una función de reward con fracciones mueve un grupo que debería quedarse quieto

- **Causa:** un reporte en el rastreador muestra que un grupo de 16 respuestas, cada una puntuada 0.3, recibió advantages pequeñas no cero. El redondeo de float32 las produjo. Los rewards binarios de 0 y 1 no caen aquí.
- **Comprobación:** un grupo donde todas las respuestas tienen el mismo reward pero las advantages no son 0.
- **Corrección:** usa rewards que un float32 pueda guardar exactamente, o revisa tú mismo las advantages de esos grupos.

## El entrenamiento sale mal después de offload en FSDP

- **Causa:** un reporte en el rastreador. Hacer offload del estado del entrenador con FSDP2 en dos o más GPUs puede corromper shards de tamaño desigual.
- **Comprobación:** valores no finitos, un salto en la loss o en la norma del gradiente, o un timeout de colectivo tras el primer offload. Pasa cuando el modelo tiene capas que no se reparten por igual entre los ranks.
- **Corrección:** ejecuta una vez con `--no-offload-train` y compara. Sigue el issue para la corrección de código.

## La actualización de pesos falla en muchas GPUs

- **Causa:** dos reportes en el rastreador. Una actualización colocitada con pipeline stages falló en NCCL 2.29 y 2.30 con un plugin de tuner, y NCCL 2.31 lo arregló. El serving determinista en dos GPUs configuró un número distinto de canales NCCL que el entrenador. La transferencia falló con un desajuste de tamaño.
- **Comprobación:** un segmentation fault o un error `Message truncated` durante la actualización de pesos.
- **Corrección:** actualiza NCCL a 2.31 o posterior para el primer caso. Para el segundo, apaga el serving determinista en motores multi-GPU hasta que se publique una corrección.

## El rollout se vuelve lento con cientos de solicitudes abiertas

- **Causa:** un reporte en el rastreador midió un costo de cliente que crece con el número de solicitudes abiertas. Eran 4.8 s con 256 solicitudes abiertas y 43.7 s con 1,536.
- **Comprobación:** tiempo de rollout que crece más rápido que el número de muestras.
- **Corrección:** mantén más bajo el número de solicitudes abiertas por motor, o sigue el issue para el cambio de cliente.

## El lanzador detiene un cluster de Ray que iniciaste tú

- **Causa:** un reporte en el rastreador muestra que seis lanzadores de ejemplo de agente detienen todo proceso con `sglang` en su línea de comando. Con `MILES_SCRIPT_EXTERNAL_RAY=1`, eso también detiene tu cluster de Ray.
- **Comprobación:** tus otros trabajos de Ray se detienen cuando termina una ejecución de Miles.
- **Corrección:** quita la limpieza de esos lanzadores, o dale a Miles su propio cluster de Ray hasta que el issue se arregle.

```takeaways
- Empieza por el primer síntoma en el log. Lee las líneas del motor antes que las del entrenador.
- Agrega un watchdog a cada run sin supervisión.
- Trata las entradas del rastreador de issues como reportes por comprobar, no como resultados que medimos.
```

Sources: Miles training backend documentation at main 08752a12; SGLang memory sizing code in the image build 0.5.22.dev46; capture/gpu/out-gb10/engine-died-503.log; capture/gpu/out-gb10/engine-died-count.txt; capture/gpu/out-gb10/503-bursts.txt; capture/gpu/out-gb10/ray-oom-4b.log; capture/gpu/out-gb10/thermostat.log; capture/gpu/summary/miles-gb10-lab.json; manuals/sglang-101/capture/gpu/out-miles/true-on-policy-error.log; Miles issues 3649, 3714, 4003, 4019, 4134, 4238; capture/gpu/out-gb10/custom-rm-noenv-hang.txt (live check, 2026-10-23); capture/gpu/out-gb10/frac-low-kv.txt (live check, 2026-10-23).