# Maneja respuestas largas con partial rollout

> El partial rollout evita que las respuestas más lentas fijen el tiempo de cada paso.

Un paso de rollout termina cuando termina su última respuesta. Si unas pocas respuestas corren hasta el límite de longitud, todo el paso las espera, y el motor tiene capacidad ociosa mientras lo hace.

Al terminar esta sección puedes medir cuánto te cuestan las respuestas largas, y evitar que ralenticen cada paso.

No hemos ejecutado partial rollout en nuestro GB10. La parte medida de esta página es la porción de cortes de nuestras ejecuciones de línea base.

## Mide primero las respuestas largas

`rollout/truncated` reporta la porción de respuestas que golpean el límite de longitud, `--rollout-max-response-len`. Nuestras tres semillas de línea base usaron un límite de 1,024 tokens. En sus primeros 8 pasos, 0.30 a 0.34 de las respuestas golpearon el límite. En sus últimos 8 pasos, el modelo había aprendido respuestas más cortas, y 0.08 a 0.12 lo hicieron. [La sección 5.3](#s-repeat-a-run) tiene los números para cada semilla.

Una porción de cortes alta tiene dos costos. Una respuesta cortada normalmente se detiene antes de su respuesta final, así que el reward matemático la puntúa 0. Y el paso espera a las respuestas más largas.

## Elige entre un límite más alto y partial rollout

Si las respuestas cortadas están cerca de ser correctas, sube `--rollout-max-response-len`. El modelo entonces recibe crédito por respuestas largas correctas, y cada paso toma más tiempo.

Si unas pocas respuestas muy largas fijan el tiempo del paso, usa partial rollout en su lugar:

```bash
-e MILES_EXTRA_ARGS="--partial-rollout --over-sampling-batch-size 48 --dynamic-sampling-filter-path miles.rollout.filter_hub.common_filters.apply_reward_nonzero_std_filter"
```

El filtro es el de [la sección 3.2](#s-train-with-the-dapo-filter).

Con partial rollout, el paso toma los grupos que terminan primero. Los grupos que no están listos vuelven al buffer de datos, y un paso posterior los continúa desde los tokens que ya tienen. El motor no genera esos tokens de nuevo.

El partial rollout funciona junto con over-sampling. `--over-sampling-batch-size` define el tamaño de cada nuevo batch de prompts que el rollout inicia cuando se queda sin grupos terminados. Mantén esa ejecución síncrona. `--fully-async` y el session server ambos rechazan `--partial-rollout`. Las generate functions de multi-turn y de agente tampoco lo soportan.

## El costo de las respuestas continuadas

Una respuesta continuada empieza bajo un conjunto de pesos y termina bajo uno posterior. Así que parte de sus tokens viene de pesos más antiguos. Vigila la brecha entre el entrenador y el motor, como en [la sección 5.2](#s-check-the-first-step), después de activar partial rollout.

## Speculative decoding, una palanca que no hemos medido

El speculative decoding es otra forma de acortar el rollout. Un draft barato adivina los siguientes tokens, y el motor los revisa todos en una pasada hacia adelante. Miles pasa las flags de speculative de SGLang con el prefijo `--sglang-`. Para un modelo con sus propias capas MTP, como GLM-4.7 o DeepSeek-V3, la documentación de Miles da estas flags:

```bash
--sglang-speculative-algorithm EAGLE --sglang-speculative-num-steps 3 --sglang-speculative-eagle-topk 1 --sglang-speculative-num-draft-tokens 4
```

Hay dos tipos de draft para empezar:

- **Un draft MTP.** Las flags de arriba usan las capas MTP del modelo como draft. Un modelo sin ellas necesita un draft separado, definido con `--sglang-speculative-draft-model-path`. A medida que el entrenamiento cambia la policy, el draft se queda atrás, y menos de sus tokens pasan la revisión. Miles puede entrenar las capas MTP con la policy: `--mtp-num-layers 1 --enable-mtp-training`, solo en el entrenador Megatron.
- **Un draft n-gram.** `--sglang-speculative-algorithm NGRAM` no necesita modelo de draft. Adivina desde tokens que el motor ya generó. SGLang lo soporta solo en CUDA, y apaga el overlap scheduler.

La documentación de Miles aconseja evitar el speculative decoding en modelos densos de menos de unos 13B parámetros. Ese consejo aplica cuando el rollout es el cuello de botella: la revisión puede costar más de lo que el draft ahorra. Nuestro Qwen3-0.6B está en ese rango, y no lo hemos medido. Si lo intentas, compara el tiempo de rollout y la brecha sobre los mismos pasos y semilla.

```takeaways
- Lee la porción de cortes antes de cambiar el límite de longitud.
- Sube el límite cuando las respuestas cortadas estén cerca de ser correctas.
- Usa partial rollout cuando unas pocas respuestas largas fijen el tiempo del paso, y luego vigila la brecha.
- Trata el speculative decoding como palanca que se mide, no como defecto, en un modelo denso pequeño.
```

Sources: capture/gpu/summary/miles-gb10-lab.json (runs.plain-48, runs.plain-48-s2, runs.plain-48-s3); Miles partial rollout and over-sampling arguments and the single-turn generate function at main 08752a12; Miles speculative decoding documentation and SGLang argument pass-through at main 08752a12; SGLang speculative decoding documentation.