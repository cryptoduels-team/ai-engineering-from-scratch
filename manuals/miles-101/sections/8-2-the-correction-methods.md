# Los métodos de corrección para la brecha

> Miles tiene varias formas de lidiar con la brecha entre el entrenador y el motor, y cada una arregla una causa distinta.

[La sección 8.1](#s-why-rl-owns-an-engine) nombra cinco fuentes de discrepancia: tokens, routing, sampling, números y staleness. Miles tiene un método para cada una. Algunos métodos eliminan una causa, y otros solo reducen su efecto en el gradiente.

Al terminar esta sección puedes explicar qué corrección arregla qué causa, y cuál de ellos medimos.

## Dos kinds de método

**Un método que elimina una causa** hace que los dos lados computen lo mismo. Después de él, esa parte de la brecha desaparece.

**Un método que repondera** deja la brecha en su lugar y cambia cuánto cuenta cada token en la loss. Evita que un token en el que los dos lados discrepan jale la actualización demasiado lejos.

Elimina causas primero, porque cada reponderación agrega varianza al gradiente.

## Los métodos

| Método | Tipo | Causa a la que apunta | Cómo activarlo |
|---|---|---|---|
| Sampling replay | elimina | sampling con top-p y top-k | un `--rollout-top-k` positivo, con o sin `--rollout-top-p` debajo de 1 |
| Routing replay | elimina | las elecciones de expertos MoE | `--use-rollout-routing-replay` |
| Sesiones token-in, token-out | elimina | ida y vuelta de texto entre turns | `--use-session-server` |
| Modo true on-policy | elimina | todas las diferencias de kernel | el contrato de [la sección 8.3](#s-why-true-on-policy-is-a-contract) |
| Importance sampling truncado | repondera | cualquier brecha restante | `--use-tis --tis-clip 2.0` |
| Una función de importance o rejection personalizada | repondera | cualquier brecha restante | `--custom-tis-function-path`, con una versión enmascarada en los ejemplos de Miles |
| Log probabilidades del motor en la razón | cambia la referencia | el denominador de la razón | `--use-rollout-logprobs` |
| Score centering | cambia la loss | deriva en el score de muestras off-policy | `--loss-type score_centering` |
| Un límite de edad de muestra | descarta muestras | staleness | `--max-weight-staleness` |

**Importance sampling truncado:** cada token recibe la razón de la probabilidad del entrenador sobre la del motor como peso, y el peso tiene tope. El tope evita que un token domine la actualización.

**Score centering:** una loss separada que usa las probabilidades top-k del sampler del motor para corregir el score de muestras off-policy. Activa una capa de salida FP32 en el motor, lo que cuesta compute y memoria de serving.

## Lo que medimos

En nuestro GB10 con Qwen3-0.6B, dos de estos tocaron nuestras ejecuciones:

- El sampling replay bajó la brecha un 11.5 por ciento, de 0.0153 a 0.0135. [La sección 4.4](#s-lower-the-logprob-gap) tiene la ejecución.
- La inferencia determinista no está en la lista, porque no elimina ninguna causa de la brecha. Hizo que el motor se repitiera, y la brecha no se movió. [La sección 4.5](#s-use-deterministic-inference) tiene las ejecuciones.

No hemos ejecutado los otros métodos. La mayoría solo importa con un modelo MoE, rollouts multi-turn, baja precisión, entrenamiento async, o una GPU Hopper.

## Nuestra opinión

Lee la brecha antes de elegir un método. En un modelo denso con sampling normal, una brecha plana de unos 0.015 es la diferencia de kernels de esa configuración. Un método de reponderación solo la esconde. Una brecha que crece tras un cambio señala una causa nueva: un sampler, un modelo MoE, rollout FP8, o muestras antiguas. Empareja el método con esa causa.

```takeaways
- Elimina una causa antes de reponderar su efecto.
- Empareja cada método con su fuente: sampler, routing, tokens, kernels o staleness.
- Mide la brecha antes y después de cada método, con la misma semilla.
```

Sources: Miles importance sampling, routing replay, sampling replay, score centering, and async arguments at main 08752a12; Miles train-infer mismatch example; capture/gpu/summary/miles-gb10-lab.json (runs.e6a-base, runs.e11-topp-topk, runs.e6b-det-triton, runs.e6c-det-flashinfer).