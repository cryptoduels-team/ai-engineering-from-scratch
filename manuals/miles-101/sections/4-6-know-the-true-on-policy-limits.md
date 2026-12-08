# Comprueba si tu GPU puede correr el modo true on-policy

> El modo true on-policy hace que el entrenador y el motor coincidan bit a bit, pero solo para los modelos y las GPUs que cubre su contrato.

El modo true on-policy promete una brecha de exactamente 0 entre el entrenador y el motor. En nuestro GB10 no inició, y el run no nos lo dijo.

Al terminar esta sección puedes comprobar tu GPU y tu modelo antes de planear un run true on-policy.

## Revisa el contrato antes de iniciar

The Miles versions we checked have one true on-policy contract. It covers dense Qwen3 models: Qwen3-0.6B and three Qwen3-4B variants. Both sides must run FlashAttention 3: the engine as its attention backend, and the trainer as its attention implementation.

FlashAttention 3 is built for Hopper GPUs. The engine check accepts compute capability 8.0 to 9.0 and refuses newer GPUs. So check two things before you plan the run:

1. Your GPU is a Hopper GPU, such as an H100 or an H200.
2. Your model is in the contract.

Si alguna respuesta es no, el modo true on-policy no puede iniciar.

## Qué pasa en otra GPU

Nuestro GB10 es una GPU Blackwell con compute capability 12.1. El motor se detuvo durante el arranque:

```listing
title: FlashAttention 3 rechaza el GB10
source: capture/gpu/out-gb10/engine-died-503.log
lang: text
note: Las primeras líneas del motor del run true on-policy.
---
[2026-10-17 21:03:03] Enable deterministic inference because of legacy rl_on_policy_target.
AssertionError: FlashAttention v3 Backend requires SM>=80 and SM<=90. Please use `--attention-backend flashinfer`.
```

El entrenador siguió y le envió peticiones al motor muerto durante una hora. [La sección 1.2](#s-add-a-watchdog) muestra esa parte, y el watchdog que la detiene.

El error sugiere FlashInfer. No sigas ese consejo para el modo true on-policy, porque el contrato nombra FlashAttention 3 en los dos lados. Con FlashInfer obtienes un run normal, no uno bit a bit.

## Qué usar en su lugar

Fuera del contrato, vigila la brecha y bájala donde puedas:

- [La sección 4.4](#s-lower-the-logprob-gap) baja la parte que viene del muestreo con top-p y top-k.
- [La sección 4.5](#s-use-deterministic-inference) hace que el motor se repita a sí mismo, lo que te ayuda a repetir un experimento.
- [La sección 5.2](#s-check-the-first-step) comprueba que la brecha en el paso 0 esté en un rango sano.

En nuestro GB10, cada paso de cada run terminado de Qwen3-0.6B sin top-p ni top-k dio una brecha entre 0.0136 y 0.0164. Ese es el rango contra el que comparar en esta configuración.

```takeaways
- Antes de planear el modo true on-policy, comprueba la generación de la GPU y la lista de modelos.
- Agrega un watchdog, porque un arranque de motor fallido no detiene el run.
- Fuera del contrato, vigila la brecha y baja la parte del sampler.
```

Sources: capture/gpu/out-gb10/engine-died-503.log; capture/gpu/summary/miles-gb10-lab.json (logprob_abs_diff per run); Miles true on-policy contract and model profiles at main 08752a12.