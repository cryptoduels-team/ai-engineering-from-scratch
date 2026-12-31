---
id: fp8-weights
title: When an FP8 checkpoint pays
card: inference-serving
kind: tradeoff
level: 3
roles: [inference-engineer, applied-ai-engineer]
rounds: [design-review, ml-depth]
tags: [fp8, quantization, throughput, gsm8k, kv-pool]
minutes: 10
lessons: []
manuals: [vllm-101#s-fit-a-bigger-model-with-fp8-weights, sglang-101#s-quantization]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Tu servidor Qwen/Qwen3-8B en BF16 cabe en una L4, pero solo con un KV pool pequeño. El publisher del modelo también ofrece un checkpoint FP8. ¿Cuándo rinde el checkpoint FP8, qué le hace a la velocidad, y qué dice nuestra comprobación GSM8K sobre el costo?

## Respuesta corta

Los pesos FP8 almacenan la mayoría de los parámetros en 1 byte en vez de 2, así que liberan memoria que el motor entrega al espacio de caché KV, y en una GPU con matemáticas FP8 también aceleran el trabajo de matriz. En nuestra L4 con reloj fijado y el espacio de caché mantenido fijo, el checkpoint FP8 dio 284.7 contra 208.8 tokens de salida por segundo a 32 usuarios, 36 por ciento más, y recortó el tiempo por token 30 por ciento. En 500 preguntas GSM8K puntuó 90.6 por ciento contra 91.8 en BF16, 1.2 puntos más bajo con intervalos superpuestos, así que la ejecución no mostró una pérdida y no puede descartar unos cuantos puntos.

## Respuesta completa

### Sirvelo

Sirve el checkpoint publicado como cualquier modelo, `Qwen/Qwen3-8B-FP8`, y no fijes ningún flag. vLLM lee el método de cuantización desde la configuración del checkpoint. SGLang hace lo mismo, y una opción `--quantization` que no calce con el checkpoint lanza excepción al arranque, excepto por unos cuantos pares compatibles conocidos. Si no existe un checkpoint FP8, vLLM puede cuantizar un modelo BF16 cuando lo carga; el manual no probó ese path.

### Sabe qué corre tu GPU

La L4 es una GPU Ada, SM 8.9, y tiene matemáticas FP8, así que las matemáticas de matriz corren en FP8 y la velocidad puede subir con la memoria libre. Las GPUs anteriores a Ada, como la A100, no tienen matemáticas FP8. Ahí vLLM mantiene los pesos en FP8 y corre un kernel weight-only: conservas el ahorro de memoria y esperas menos ganancia de velocidad. El manual no probó tal GPU.

### El resultado en la L4

La sesión se fijó en 900 MHz, dos semillas cada una, el espacio de caché mantenido en 24,096 tokens en ambas corridas:

| Usuarios | TPOT mediano, BF16 / FP8 | Salida tok/s, BF16 / FP8 | Reloj SM mediano, BF16 / FP8 |
|---|---|---|---|
| 32 | 119.9 / 83.8 ms | 208.8 / 284.7 | 881 / 900 MHz |
| 1 | no comparado / 35.3 ms | no comparado / 25.4 | 210 / 900 MHz |

A 32 usuarios los rangos de semillas no se solaparon para ninguno de los dos números, y el reloj BF16 fue cerca de 2 por ciento más bajo, mucho menos que la brecha. A un usuario la ejecución BF16 cayó a 210 MHz porque la GPU throttled, así que los dos no se comparan.

### Qué libera

La prueba de velocidad mantuvo el espacio de caché fijo, así que no midió el espacio de caché más grande. La ganancia de espacio viene de los bytes. Las ejecuciones de SGLang en la misma L4 dejaron crecer el espacio de caché y cambiaron los pesos y la caché juntos: el espacio de caché pasó de 24,094 tokens en BF16 a 142,369 con pesos FP8 y una caché FP8, 5.91 veces más, y la salida a 64 usuarios pasó de 250.85 a 735.91 tokens por segundo, porque el espacio de caché BF16 estaba lleno y el FP8 no. A un usuario FP8 aun fue más rápido, 39.66 contra 60.16 ms por token, porque decodificación lee cada peso por cada token y los pesos FP8 son la mitad de bytes.

En la GB10 con Qwen3-30B-A3B el par FP8 hizo lo mismo: los pesos pasaron de 57.75 a 29.75 GB, el tiempo de carga de 323.61 a 152.29 s, y el espacio de caché de 227,243 a 1,083,008 tokens, 4.77 veces más, porque los pesos más pequeños liberaron memoria y cada token tomó la mitad de bytes. El rendimiento fue 1.73 a 1.88 veces más alto en cada concurrencia, porque decodificación en esa máquina lee pesos desde una memoria con bandwidth modesto.

### La comprobación de precisión

Las primeras 500 preguntas GSM8K, 8-shot y greedy, en la L4 el 2026-10-23:

| Engine | Config | Correctas | Precisión | Intervalo Wilson 95 por ciento |
|---|---|---|---|---|
| vLLM | BF16 | 459/500 | 91.8% | 89.1 a 93.9 |
| vLLM | Pesos FP8 | 453/500 | 90.6% | 87.7 a 92.9 |
| vLLM | Pesos FP8 + KV FP8 | 453/500 | 90.6% | 87.7 a 92.9 |
| SGLang | BF16 | 458/500 | 91.6% | 88.8 a 93.7 |
| SGLang | Pesos FP8 | 456/500 | 91.2% | 88.4 a 93.4 |
| SGLang | Pesos FP8 + KV FP8 | 460/500 | 92.0% | 89.3 a 94.1 |

Todos los intervalos se superponen. La ejecución no mostró una diferencia, y con 500 preguntas no puede descartar una pérdida de unos cuantos puntos. Es un modelo y un ensayo de rendimiento. Corre tus propios prompts en ambos checkpoints antes de producción.

### Cuándo no rinde

- El espacio de caché tiene margen y la GPU no tiene matemáticas FP8: poca ganancia para el riesgo.
- Una tarea que depende de cadenas largas de razonamiento: corre tu propia comprobación primero.
- El modelo aun no cabe en FP8: un checkpoint de 4-bit almacena la mayoría de los pesos en medio byte, y en una tarjeta de 24 GB esa es la forma común de servir un modelo de 14B. Un modelo de 4-bit puede perder más precisión que FP8, y la pérdida depende del modelo y del método.

## Seguimientos

- **Nivel 3:** El espacio de caché se mantuvo fijo en la prueba de velocidad. ¿Qué escondió eso, y qué mostró? Esperado: escondió el espacio de caché más grande que libera FP8, así que la prueba solo muestra el cambio de velocidad; la ganancia de espacio viene de los bytes, y la ejecución de SGLang que dejó crecer el espacio de caché pasó de 24,094 a 142,369 tokens con una caché FP8 también.
- **Nivel 3:** ¿Por qué la fila de un usuario no se comparó? Esperado: la ejecución BF16 cayó a 210 MHz, por debajo del lock de 900 MHz, porque la GPU throttled; un lock acota el reloj y no puede detener un throttle, así que las dos ejecuciones estuvieron en relojes diferentes.
- **Nivel 4:** En la GB10 el par FP8 casi duplicó la velocidad en toda carga, mientras que un reporte de campo de una caché FP8 sola fue un poco más lento por token. Reconcilia los dos. Esperado: la GB10 decodea desde una memoria con bandwidth modesto, así que la mitad de bytes de pesos dio casi el doble de velocidad; una caché FP8 sola no cambia bytes de pesos y agrega el trabajo de escala, así que gana en capacidad y no en velocidad por token.

## Respuestas incorrectas

- "FP8 siempre acelera decode." Solo en una GPU con matemáticas FP8, como Ada, Hopper y Blackwell; en una A100 vLLM mantiene los pesos en FP8 y corre un kernel weight-only, así que conservas el ahorro de memoria y esperas menos ganancia de velocidad.
- "Pasa --quantization fp8 por seguridad." vLLM lee el método desde la configuración del checkpoint, y en SGLang una opción que no calce con el checkpoint lanza excepción al arranque, así que no pases ningún flag para un checkpoint publicado.
- "Una caída de 1.2 puntos en GSM8K significa que FP8 pierde precisión." Los dos intervalos se superponen, así que esta corrida no mostró una diferencia; tampoco puede descartar una pérdida de unos cuantos puntos, y por eso corres tus propios prompts en ambos checkpoints.
- "Si FP8 es bueno, 4-bit es el doble de bueno." Un modelo de 4-bit puede perder más precisión que un modelo FP8, y la pérdida depende del modelo y del método; úsalo cuando el modelo no cabe en FP8, como un modelo de 14B en una tarjeta de 24 GB, y pruébalo.

## Enseñado en

[Fit a bigger model with FP8 weights](../../../manuals/vllm-101/sections/2-5-fit-a-bigger-model-with-fp8-weights.md) y [la sección de cuantización de SGLang](../../../manuals/sglang-101/sections/4-3-quantization.md) dan las corridas de la L4 y la GB10 y la tabla GSM8K.