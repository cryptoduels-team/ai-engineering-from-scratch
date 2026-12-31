---
id: trainer-rejects-the-attention-backend
title: The trainer rejects the attention name
card: scenarios
kind: incident
level: 1
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [screen, debugging]
tags: [rl, attention-backend, trainer, true-on-policy, miles]
minutes: 15
lessons: []
manuals: [miles-101#s-troubleshoot-by-symptom, miles-101#s-know-the-true-on-policy-limits, sglang-101#s-sglang-as-an-rl-rollout-engine]
practice: []
cheatsheet: []
related: [scenarios/dead-engine-and-watchdog]
updated: 2026-11-03
system:
  version: Miles main 08752a12 with its own SGLang 0.5.22 build
  model: Qwen/Qwen3-0.6B
  hardware: un GB10 con 128 GB de memoria unificada
source:
  - manuals/sglang-101/capture/gpu/out-miles/true-on-policy-error.log
  - manuals/miles-101/sections/7-1-troubleshoot-by-symptom.md
  - manuals/miles-101/sections/4-6-know-the-true-on-policy-limits.md
  - manuals/sglang-101/sections/7-2-sglang-as-an-rl-rollout-engine.md
---

## Situación

Un ingeniero quiere achicar el gap de probabilidad de log entre el rollout engine y el trainer. El engine corre su backend de attention Triton, así que ella configura la implementación de attention del trainer a `triton` también, con un nombre que copió de un ejemplo. La idea es que dos lados con un nombre de kernel coinciden en más números.

La ejecución termina unos un minuto después de la primera línea del launcher. El trainer imprime un `ValueError`, y una línea de la capa de tolerancia a fallos dice que el init del trainer falló. Ella pregunta si la imagen está rota y si jala otro tag.

## Evidencia

- [la línea del launcher, el error del trainer y el init fallido](evidence/the-error.txt)
- [la entrada de troubleshooting para este error](evidence/manual-entry.txt)
- [de dónde vino el valor de la flag, y la única pareja que ambos lados aceptan](evidence/why-the-value-was-wrong.txt)
- [el contrato true on-policy: los modelos, el kernel y los dos chequeos](evidence/the-contract.txt)

## Preguntas

1. ¿Qué proceso levantó el error, y qué lista imprime el error?
2. ¿En qué difiere este fallo de un rollout engine que muere en el arranque?
3. ¿Por qué un nombre que el engine acepta no llega al trainer como un nombre válido?
4. ¿Hay una pareja de settings que le da un kernel a ambos lados en esta máquina?
5. ¿Qué cambias, y qué línea en el próximo log muestra que la ejecución está sana?

## Recorrido

1. **Lee el error.** El trainer levantó `ValueError: Specified attn_implementation="triton" is not supported`, e imprimió los nombres que acepta: `eager`, `flash_attention_2`, `flash_attention_3`, `flash_attention_4`, `sdpa`, `flex_attention`, y sus formas paged. La siguiente línea, del trainer controller, lee `phase=fail` para `fn=init` después de 0.7 s. El trainer nunca se levantó, y el job lo dijo y se paró. La línea del launcher y la línea de fail están un minuto apartadas. Un rollout engine muerto, por el contrario, deja el job corriendo por una hora con errores HTTP 503.
2. **Localiza la sección correspondiente del manual.** La página de troubleshooting tiene este síntoma: un nombre de attention del trainer que la librería transformers instalada no acepta, como `triton`. El chequeo es un `ValueError` que lista las implementaciones aceptadas, y el fix es escoger una de esa lista. Las ejecuciones del manual dejaron la setting del trainer en su valor predeterminado.
3. **Ve de dónde vino el nombre.** El engine y el trainer mantienen dos listas diferentes. En el actor FSDP, un bridge a la attention Triton del engine se enciende solo cuando el build reporta una GPU AMD. En una GPU NVIDIA el valor va directo a la librería transformers, que no tiene attention llamada `triton`. El ejemplo que la engineer copió era para el otro tipo de GPU.
4. **Lee el contrato.** Miles tiene un solo pairing donde ambos lados corren un kernel: el engine en su backend `fa3` y el trainer en `flash_attention_3`, para los modelos Qwen3 dense en el contrato, y ese kernel acepta GPUs con compute capability 8.0 a 9.0. La GB10 está fuera de ese rango, así que en esta máquina ninguna setting pone un kernel en los dos lados. El consejo del manual fuera del contrato es vigilar el gap y bajar su parte de sampler.

## Resolución

Remueve la opción de attention del lado del trainer, o setéala a un nombre de la lista del propio error. Deja el engine en su backend. Las dos listas son diferentes, y el único pairing que hace bit-exact a ambos lados necesita una GPU Hopper, que esta máquina no es. La ejecución sana entonces muestra una línea `rollout 0` dentro de minutos, y un gap de step-0 dentro del rango de las ejecuciones sanas en esta máquina, 0.0136 a 0.0164 para este modelo sin top-p ni top-k.

## Desvíos

- "La imagen está rota, jala otro tag." El error es un chequeo de valor en la librería del trainer contra su propia lista de nombres. Las ejecuciones del manual usaron esta imagen con el nombre default y completaron.
- "Dale al engine el mismo nombre que al trainer, para que los nombres matcheen." El engine acepta `triton` y el trainer no. Que los nombres coincidan no da kernels matched, y el trainer aún se rehúsa a arrancar.
- "Usa la pareja del contrato, FlashAttention 3 en ambos lados." El backend FA3 del engine rechaza la GB10 en el arranque, por su rango de compute capability, y el job entonces corre una hora contra un engine muerto.

## Generaliza

Dos componentes que leen la misma palabra no leen la misma cosa. Cada uno comprueba una setting contra su propia lista, y un error que imprime la lista es el fix más rápido que conseguirás. Lee la lista, escoge de ella, y no esperes que un nombre compartido compre numéricos compartidos. El acuerdo bit-exact entre un servidor y un trainer es un contrato con una lista de modelos y un rango de hardware, no una opción.

## Enseñado en

El manual de Miles lista este error en [su tabla de síntomas](../../../manuals/miles-101/sections/7-1-troubleshoot-by-symptom.md) y el contrato que ambos lados deben cumplir en [la página de límites de true on-policy](../../../manuals/miles-101/sections/4-6-know-the-true-on-policy-limits.md), y el manual de SGLang muestra la misma corrida y de dónde vino el valor de la flag en [su página de RL rollout engine](../../../manuals/sglang-101/sections/7-2-sglang-as-an-rl-rollout-engine.md).