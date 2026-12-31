---
id: fp8-kv-cache
title: What an FP8 KV cache buys and costs
card: inference-serving
kind: tradeoff
level: 2
roles: [inference-engineer, applied-ai-engineer]
rounds: [ml-depth, design-review]
tags: [fp8, kv-cache, capacity, accuracy, attention-backend]
minutes: 10
lessons: []
manuals: [vllm-101#s-fit-more-users-with-an-fp8-kv-cache, sglang-101#s-quantization]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Tu servidor encola solicitudes porque la caché KV está llena. Alguien sugiere `--kv-cache-dtype fp8`. ¿Qué compra, qué puede costar, y cómo compruebas ambas cosas antes de producción?

## Respuesta corta

Una caché KV FP8 almacena cada clave y valor en 1 byte en vez de 2, así que la misma memoria sostiene el doble de tokens: para Qwen/Qwen3-8B un token baja de 144 KiB a 72 KiB, y un GiB sostiene unos 14,600 tokens en vez de unos 7,300. Puede costar precisión, porque FP8 necesita un scale por tensor y un checkpoint sin scales corre con un scale de 1.0, y puede cambiar el attention backend, que en nuestra L4 rompió el primer arranque. Compruébalo con una ejecución de precisión en tu propia tarea y con el registro de arranque: en 500 preguntas GSM8K nuestra corrida FP8 KV puntuó 90.8 por ciento contra 91.8 en BF16, con intervalos superpuestos.

## Respuesta completa

### Qué compra

Solo cambia la caché; los pesos se quedan en BF16. Usa la fórmula del KV con 1 byte por valor. Caben el doble de tokens, así que caben el doble de usuarios a la misma longitud, o cada usuario puede tener un contexto el doble de largo.

El cambio de velocidad es pequeño. Con el espacio de caché fijado en 24,096 tokens en nuestra L4, un usuario obtuvo un TPOT mediano de 101.8 ms contra 104.1 ms en BF16, 2.3 por ciento más rápido al mismo reloj de 210 MHz, y los rangos de semillas no se solaparon. A 32 usuarios los rangos de semillas se solaparon y la ejecución FP8 tuvo un reloj más alto, así que el manual no reclama ganancia ahí. Dos cosas cambiaron juntas en esa corrida, el dtype de la caché y el attention backend.

Un reporte de campo muestra el efecto de capacidad a escala. Con una caché BF16 un servicio produjo 1,558 tokens por segundo con 32 solicitudes simultáneas y se quedó sin memoria a 64. Con una caché FP8 llegó a 2,192 tokens por segundo a 64, cerca de 41 por ciento por encima del mejor resultado BF16, mientras era unos cuantos por ciento más lento por token en cada concurrencia que ambas podían correr. Ganó porque caben el doble de solicitudes: el contexto que se sostiene en memoria pasó de unos 686,000 a unos 1.37 millones de tokens.

### Qué cuesta

FP8 necesita un scale para cada tensor. Sin un archivo de scale, cada scale es 1.0. vLLM registra `Using KV cache scaling factor 1.0` y SGLang registra `Using FP8 KV cache but no scaling factors provided`. El equipo de vLLM trata un scale de 1.0 como el peor caso para precisión; en sus pruebas la mayoría de los modelos se quedó cerca de BF16, y una familia de modelos en un backend de atención latente no.

Nuestra propia comprobación, el 2026-10-23, corrió las primeras 500 preguntas GSM8K, 8-shot y greedy, en la L4. Qwen3-8B no tiene KV scales, así que las ejecuciones FP8 KV usaron un scale de 1.0:

| Engine | Config | Correctas | Precisión | Intervalo Wilson 95 por ciento |
|---|---|---|---|---|
| vLLM | BF16 | 459/500 | 91.8% | 89.1 a 93.9 |
| vLLM | caché KV FP8 | 454/500 | 90.8% | 87.9 a 93.0 |
| SGLang | BF16 | 458/500 | 91.6% | 88.8 a 93.7 |
| SGLang | caché KV FP8 | 458/500 | 91.6% | 88.8 a 93.7 |

Cada intervalo solapa el intervalo BF16, así que esta corrida no mostró una diferencia. Con 500 preguntas no puede descartar una pérdida de unos cuantos puntos. Es un modelo y un ensayo de rendimiento. Un modelo con un layout de atención diferente puede perder más.

### La trampa del backend en una L4

El primer arranque FP8 en nuestra L4 falló. FlashAttention en vLLM 0.31.0 lee una caché FP8 solo en GPUs de centro de datos Hopper y Blackwell, y la L4 es una GPU Ada, SM 8.9. Así que vLLM se movió a FlashInfer, que construye sus kernels en el primer arranque, y esa build falló en nuestro nodo. El arreglo fue `--attention-backend TRITON_ATTN`, que lee FP8 y no necesita build, con `VLLM_USE_FLASHINFER_SAMPLER=0` por la misma razón. Lee la línea del attention backend tras cada cambio al dtype de la caché.

### Comprueba que tus scales cargan

1. Busca en el weight index del checkpoint nombres de tensors que terminen en `k_scale` o `v_scale`. Para un checkpoint con index, sin output significa sin scales. Un checkpoint con un solo archivo de pesos no tiene index; para él, lista los nombres de tensors con el paquete Python `safetensors`.
2. Lee el registro de arranque por la advertencia de escala. Si el checkpoint tiene scales y la advertencia aun se imprime, el loader los descartó. En 0.31.0 una familia de modelos nunca carga sus KV scales, y el issue está abierto.
3. Corre tus propios prompts con y sin FP8 y compara las respuestas antes de ir a producción.

El checkpoint FP8 de Qwen3-30B-A3B lista weight scales y ningún KV scale, así que los weight scales no implican KV scales.

### El orden de las comprobaciones

1. ¿El espacio de caché es el límite? Lee el uso de caché y la cola. Si el espacio de caché tiene margen, mantén el dtype del modelo.
2. Busca KV scales en el checkpoint.
3. Arranca el servidor y lee la línea del backend y la advertencia de escala.
4. Corre una comprobación de precisión en tu propia tarea.
5. Mide velocidad al mismo reloj, y espera poco cambio por token.

## Seguimientos

- **Nivel 2:** El espacio de caché tiene margen y las solicitudes no encolan. ¿Aun cambias? Esperado: no; el dtype de la caché es una decisión de capacidad, y con margen en el espacio de caché no compra nada y aun carga los riesgos de precisión y backend.
- **Nivel 3:** Se imprime la advertencia de escala aunque el checkpoint tiene tensors k_scale. ¿Qué significa? Esperado: el loader descartó los scales; en 0.31.0 una familia de modelos nunca carga sus KV scales y el issue está abierto, así que el servidor corre con un scale de 1.0 hasta que cambies el checkpoint o la versión.
- **Nivel 3:** ¿Por qué falló el primer arranque FP8 en la L4 y no en una GPU de centro de datos? Esperado: el attention backend por defecto lee una caché FP8 solo en GPUs de centro de datos Hopper y Blackwell, así que vLLM cayó a un backend que compila sus kernels en el primer arranque, y esa build falló; el backend Triton lee FP8 y se salta la compilación.
- **Nivel 4:** La comprobación GSM8K dio 91.8 contra 90.8 por ciento, y los dos intervalos se superponen. ¿Qué puedes concluir? Esperado: esta corrida no mostró una diferencia y no puede descartar una pérdida de unos cuantos puntos; es un modelo y un ensayo de rendimiento, así que corre la misma comprobación en tu modelo y tarea, y espera que un modelo con otro layout de atención pierda más.

## Respuestas incorrectas

- "La KV caché FP8 reduce la memoria a la mitad, así que duplica el throughput." Duplica los tokens que caben; en el reporte de campo era unos cuantos por ciento más lenta por token en toda carga que ambas cachés podían correr, y ganó solo porque la caché BF16 se agotó a 64 solicitudes.
- "El checkpoint es FP8, así que los KV scales están ahí." Los weight scales y los KV scales son tensors diferentes; el checkpoint FP8 de Qwen3-30B-A3B lista weight scales y ningún k_scale o v_scale, así que su caché corrió con un scale de 1.0.
- "La precisión es una propiedad del modelo, así que pruébala una vez." La pérdida depende del modelo, del layout de atención y de la tarea; una familia que necesita scales calibrados perdió precisión con un scale de 1.0 mientras la mayoría de los modelos se quedó cerca de BF16 en las mismas pruebas.
- "El attention backend no importa para un dtype de caché." En la L4 el cambio de dtype movió a vLLM a otro backend y el arranque falló; lee la línea del backend tras cada cambio al dtype de la caché.

## Enseñado en

[Fit more users with an FP8 KV cache](../../../manuals/vllm-101/sections/2-4-fit-more-users-with-an-fp8-kv-cache.md) y [la sección de cuantización de SGLang](../../../manuals/sglang-101/sections/4-3-quantization.md) miden el pool, la velocidad y la precisión GSM8K en ambos engines.