# Haz rollout en FP8 y entrena en BF16

> El rollout en FP8 hace la generación más barata y hace que el entrenador y el motor discrepen más, así que necesita una corrección.

El rollout a menudo es la fase más larga de un paso. Correr el motor en FP8 reduce a la mitad los bytes de cada peso que el motor lee. El entrenador mantiene sus pesos en BF16, así que los dos lados ahora computan con números distintos a propósito.

Al terminar esta sección puedes elegir un modo de baja precisión, y saber qué corrección emparejar con él.

No hemos ejecutado rollout en FP8 en nuestro GB10. Esta página viene de la documentación de baja precisión y las flags de Miles.

## Elige un modo

La documentación de Miles lista cuatro formas de mezclar precisiones:

| Modo | Rollout | Entrenamiento | Úsalo cuando |
|---|---|---|---|
| 1 | FP8 | BF16 | quieres un rollout más barato con el menor cambio al entrenamiento |
| 2 | FP8, block-wise | FP8, block-wise | el rollout y el entrenamiento necesitan la velocidad |
| 3 | MXFP8 | MXFP8 | entrenas en GPU Blackwell de datacenter |
| 4 | NVFP4 | NVFP4 | entrenas los expertos ruteados de un modelo MoE en GPU Blackwell de datacenter |

Empieza con el modo 1. Solo cambia el checkpoint que carga el motor.

El modo 1 es el inicio más fácil, pero no es seguro en todos los casos. No hemos probado estos límites. Vienen de reportes publicados:

- Un estudio de 2026 encontró que el rollout FP8 con entrenamiento BF16 igualó a BF16 en rollouts de menos de unos 4K tokens. A 8K tokens se alejó, y a 16K tokens colapsó. También falló antes en tareas difíciles para el modelo base.
- Un post del equipo de Miles y sus socios encontró que el desajuste crece con el tamaño MoE, de 30B a 1T parámetros. Su respuesta es FP8 en ambos lados, como en el modo 2.
- Otra biblioteca de RL advierte sobre modelos pequeños. Ahí el costo de cuantizar los pesos en cada actualización de pesos puede ser mayor que el tiempo que FP8 ahorra.

[Las fuentes](#s-ref-sources) listan el estudio, el post y la documentación de la biblioteca.

## Configura el modo 1

Dale al motor un checkpoint FP8 y dale al entrenador los pesos BF16:

- `--hf-checkpoint` apunta al checkpoint FP8. El motor lo carga.
- El entrenador carga los pesos BF16. En el entrenador Megatron, `--ref-load` apunta a ellos.

El modo 1 necesita el entrenador Megatron. El entrenador FSDP también carga sus propios pesos desde `--hf-checkpoint`, así que con FSDP ambos lados cargarían el checkpoint FP8. Nuestras ejecuciones en el GB10 usan FSDP, que es una razón por la que no hemos ejecutado el modo 1.

**FP8 block-wise:** un formato que almacena una escala por cada bloque de 128 por 128 pesos. La documentación lo lista para GPU Hopper, para Blackwell B200 y posteriores, y para AMD MI350X y MI355X.

Revisa la primera actualización de pesos con `--check-weight-update-equal --check-weight-update-allow-quant-error`. La segunda flag deja que la revisión admita el redondeo que agrega FP8.

## Empárelo con una corrección

El redondeo FP8 se suma a la brecha entre el entrenador y el motor. La brecha ahora tiene una causa que ninguna configuración de kernel elimina. La documentación empareja el modo 1 con routing replay en modelos MoE. Como opción, ofrece una corrección de importance sampling con tope:

- **Importance sampling con tope:** `--use-tis --tis-clip 2.0` pondera cada token por la probabilidad del entrenador sobre la del motor. Esa razón lleva tope.
- **Routing replay:** en un modelo MoE, agrega `--use-rollout-routing-replay`, para que el redondeo FP8 tampoco cambie las elecciones de experto. [La sección 3.4](#s-train-a-moe-model) lo explica.

[La sección 8.2](#s-the-correction-methods) compara las correcciones.

## Qué medir

Mede la brecha en el paso 0 y sobre los primeros pasos, con y sin rollout FP8. Mede también el tiempo de rollout, porque no tenemos números de cuánto ahorra FP8 en un modelo pequeño.

La documentación lista B200, B300, GB200 y GB300 para los modos 3 y 4. Nuestro GB10 no está en ninguna de las dos listas, así que no podemos probar estos modos como están documentados.

```takeaways
- Empieza con rollout FP8 y entrenamiento BF16, y espera problemas en rollouts largos, tareas difíciles y modelos MoE grandes.
- Revisa la primera actualización de pesos con la tolerancia de cuantización activada.
- Agrega routing replay en un modelo MoE, y una corrección de importance sampling con tope cuando la brecha crezca.
```

Sources: Miles FSDP actor at main 08752a12 (the trainer weights load from the hf_checkpoint argument), Miles low-precision documentation, weight update check arguments, and importance sampling arguments at main 08752a12; Jet-RL, arXiv 2601.14243; Unified FP8, LMSYS blog, 2025-11-25; SkyRL quantized rollouts documentation.