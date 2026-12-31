---
id: kv-pool-users-fit
title: How many users fit in the KV pool
card: inference-serving
kind: estimate
level: 2
roles: [inference-engineer, applied-ai-engineer, forward-deployed-ai-engineer]
rounds: [screen, system-design]
tags: [kv-cache, gpu-memory, capacity, max-model-len]
minutes: 10
lessons: [phases/07-transformers-deep-dive/12-kv-cache-flash-attention]
manuals: [vllm-101#s-count-the-memory-before-you-pick-a-gpu]
practice: []
cheatsheet: [serving-engines-compared]
related: [inference-serving/goodput-sets-the-cap]
updated: 2026-11-03
---

Sirves `Qwen/Qwen3-8B` en una GPU con una longitud máxima de modelo de 8,192 tokens. Al arranque el servidor imprime una concurrencia máxima de 2.94, y un manager pregunta si la GPU puede servir a solo tres usuarios a la vez. Tus usuarios envían unos 512 tokens de prompt y reciben unos 128 tokens de vuelta. ¿Cómo respondes?

## Respuesta corta

La cifra que se muestra al arrancar asume que cada usuario llena toda la longitud máxima del modelo, y los usuarios reales sostienen mucho menos. Cuenta los bytes KV por token, divide el espacio de caché KV entre ese número, y luego divide el espacio de caché entre el contexto que un usuario realmente sostiene. En la L4 del manual de vLLM, en el espacio de caché de 24,096 tokens caben 37 usuarios con 640 tokens cada uno.

## Respuesta completa

### Bytes por token

Cada token en una solicitud en corrida guarda sus claves y values en memoria GPU hasta que la solicitud termina:

```text
KV bytes per token = layers x KV heads x head size x 2 x bytes per value
```

El factor 2 cuenta la clave y el valor. `Qwen/Qwen3-8B` tiene 36 capas, 8 KV heads y un head size de 128. En BF16 un value toma 2 bytes, así que un token toma 144 KiB. Los KV heads deciden este número, no el conteo de parámetros: `Qwen/Qwen3-30B-A3B-Instruct-2507` tiene más pesos pero toma 96 KiB por token.

### De bytes a usuarios

El servidor entrega a la caché KV la memoria que queda tras los pesos y el perfil de arranque. La línea del espacio de caché en el registro da el resultado en tokens:

```text
GPU KV cache size: 24,096 tokens, Maximum concurrency for 8,192 tokens per request: 2.94x
```

El 2.94 divide el espacio de caché entre los 8,192 tokens completos. Un usuario con 512 tokens de prompt y 128 tokens de salida sostiene 640 tokens al final de la respuesta. El mismo espacio de caché sostiene 37 usuarios así. Durante el barrido de carga el registro mostró 40 solicitudes en corrida con la caché 99.5 por ciento llena, porque los usuarios al inicio de su respuesta sostienen menos tokens.

### Qué cambiar si aun es demasiado pequeño

1. Baja la longitud máxima de modelo al contexto más largo que envían los usuarios. Esto evita que una solicitud larga tome una porción grande del espacio de caché. Aquí no agrega usuarios, porque el espacio de caché se queda igual.
2. Usa una caché KV FP8. Reduce a la mitad los bytes por token.
3. Usa pesos FP8 para liberar memoria para la caché.
4. Usa una GPU con más memoria, o parte el modelo entre GPUs.

## Seguimientos

- **Nivel 2:** ¿Qué le pasa a una solicitud que necesita más blocks de los que hay libres? Esperado: espera en la cola. Una solicitud en corrida que necesita un block cuando no hay ninguno libre se detiene y se computa de nuevo más tarde.
- **Nivel 2:** ¿Por qué el modelo de mixture-of-experts usa menos memoria KV por token que el modelo dense? Esperado: tiene menos KV heads, y los KV heads, no los pesos, fijan los bytes por token.
- **Nivel 3:** ¿Cómo compruebas tu conteo tras un arranque? Esperado: lee la línea de memoria y la línea del espacio de caché en el registro de arranque, y compáralas con el conteo desde la configuración del modelo.
- **Nivel 3:** ¿Cuál es el costo de la caché KV FP8? Esperado: una posible pérdida de calidad, así que mídela en tu propio eval antes de enviarla.

## Respuestas incorrectas

- "Divide la memoria de la GPU entre el tamaño del modelo." Los pesos son solo una parte. Los usuarios que caben dependen del espacio de caché KV y del contexto por usuario.
- "La concurrencia máxima en el log es el límite de usuarios." Asume que cada usuario llena la longitud máxima de modelo, lo cual los usuarios reales no hacen.
- "Más parámetros siempre significan más memoria KV por token." Los bytes por token dependen de las capas, los KV heads y el head size.

## Enseñado en

La [sección de memoria de vLLM 101](../../../manuals/vllm-101/sections/2-1-count-the-memory-before-you-pick-a-gpu.md) cuenta el pool desde el log de arranque, y la [lección de KV caché](../../../phases/07-transformers-deep-dive/12-kv-cache-flash-attention/) construye la caché.