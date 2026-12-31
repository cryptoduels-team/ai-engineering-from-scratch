---
id: multi-lora-serving-cost
title: What many LoRA adapters cost one server
card: inference-serving
kind: design
level: 2
roles: [inference-engineer, applied-ai-engineer]
rounds: [system-design, screen]
tags: [lora, adapters, max-loras, prefix-cache, cuda-graphs]
minutes: 8
lessons: [phases/17-infrastructure-and-production/09-production-quantization]
manuals: [vllm-101#s-serve-many-fine-tunes-with-multi-lora, sglang-101#s-prefix-friendly-prompts]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Tienes veinte fine-tunes de un modelo base, cada uno un adaptador LoRA, y quieres servirlos desde un servidor vLLM. ¿Qué fijas, qué decide el costo, y qué más cambia en el servidor cuando LoRA está encendido?

## Respuesta corta

Activa LoRA en el arranque con `--enable-lora`, nombra los adaptadores con `--lora-modules`, y deja que cada solicitud escoja uno en su campo `model`. Tres límites fijan el costo: `--max-loras`, que usa por defecto 1 y topa los adaptadores que corren en un lote, `--max-lora-rank`, que usa por defecto 16 y reserva memoria para el proceso más grande, y `--max-cpu-loras` para adaptadores que se mantienen en memoria CPU listos para cargar. LoRA también cambia la caché de prefijo, porque el adaptador es parte de cada clave del bloque, de modo que dos adaptadores nunca comparten bloques almacenados en caché, y agrega CUDA graphs por adaptador, así que el arranque toma más tiempo y usa más memoria.

## Respuesta completa

### Arráncalo

```bash
vllm serve Qwen/Qwen3-8B \
  --enable-lora \
  --lora-modules support=/adapters/support legal=/adapters/legal \
  --max-loras 4 --max-lora-rank 64
```

Cada path es una carpeta en el formato PEFT que la mayoría de las librerías de entrenamiento escribe: `adapter_config.json` y los pesos en `adapter_model.safetensors`, o `adapter_model.bin`. Una solicitud escoge un adaptador por su nombre en el campo `model`, y `/v1/models` lista el modelo base y cada adaptador. Las solicitudes para diferentes adaptadores pueden correr en el mismo lote. El manual corrió esto con Qwen3-0.6B y dos adaptadores públicos de proceso 8 y rank 64, y una solicitud de chat a cada adaptador devolvió HTTP 200.

### Dimensiona los tres límites

| Flag | Default | Qué limita |
|---|---|---|
| `--max-loras` | 1 | los adaptadores que pueden correr en un lote en la GPU |
| `--max-lora-rank` | 16 | el adaptador rank más grande que acepta el servidor |
| `--max-cpu-loras` | sin fijar | los adaptadores que se mantienen en memoria CPU, listos para cargar |

El valor predeterminado de un adaptador por lote es bajo para un servidor con muchos adaptadores. Las solicitudes para un segundo adaptador esperan hasta que termina el lote del primer adaptador. Sube `--max-loras` al número de adaptadores que están ocupados al mismo tiempo. Fija `--max-lora-rank` al rank más grande de tus adaptadores y no más alto: el servidor reserva memoria para el proceso más grande que acepta, y la documentación aconseja contra un valor predeterminado grande como 256. Los adaptadores en memoria CPU cargan rápido cuando una solicitud los nombra, así que dimensiona `--max-cpu-loras` para los adaptadores que están calientes.

### Carga adaptadores mientras el servidor corre

Con `VLLM_ALLOW_RUNTIME_LORA_UPDATING=True` puedes hacer POST a `/v1/load_lora_adapter` con un nombre y un path, y a `/v1/unload_lora_adapter` para quitarlo. Enciende esto solo cuando confíes en todo el que llama al servidor, porque la ruta carga archivos desde un path que da quien llama.

### Qué cambia en otro lugar

- **La caché de prefijo.** El adaptador es parte de cada clave del bloque en vLLM y de la llave del árbol en SGLang. Dos adaptadores nunca comparten bloques almacenados en caché, ni siquiera para el mismo prompt. Un prompt del sistema compartido se almacena en caché una vez por adaptador, no una vez.
- **Los CUDA graphs.** vLLM captura graphs separados para lotes con un adaptador. Más adaptadores y más tamaños de graph agregan tiempo de arranque y memoria.
- **Los nombres.** Desde 0.31 un adaptador no puede tener el nombre de un modelo servido.

El manual no midió el costo del conteo de adaptadores ni del proceso en su hardware.

### Escoge el formato base con LoRA en mente

La guía de elección de la lección dice que un base GPTQ de 4-bit soporta adaptadores LoRA en vLLM, con los kernels Marlin rápidos, mientras que los formatos de 4-bit de microscaling no soportaban LoRA a inicios de 2026. Para un modelo base más muchas variantes fine-tuneadas, GPTQ es el path de 4-bit; AWQ es la elección cuando no hay LoRA, y FP8 cuando la calidad no debe moverse.

## Seguimientos

- **Nivel 2:** Dos tenants envían el mismo prompt del sistema largo a través de dos adaptadores diferentes. ¿La segunda solicitud acierta en la caché? Esperado: no; el adaptador es parte del clave del bloque en vLLM y de la llave del árbol en SGLang, así que dos adaptadores nunca comparten bloques ni siquiera para tokens idénticos.
- **Nivel 3:** Las solicitudes para el segundo adaptador esperan aunque la GPU está ociosa. ¿Por qué? Esperado: el tope de adaptadores usa por defecto 1, así que solo un adaptador corre en un lote y las solicitudes para otro adaptador esperan hasta que ese lote termina; súbelo al número de adaptadores que están ocupados al mismo tiempo.
- **Nivel 3:** ¿Por qué no fijas el límite de proceso en 256 por seguridad? Esperado: el servidor reserva memoria para el proceso más grande que acepta, así que un límite alto toma memoria del espacio de caché KV para adaptadores que no tienes; fíjalo a tu rank más grande.
- **Nivel 4:** También quieres pesos de 4-bit para el modelo base. ¿Qué formato, y qué descarta? Esperado: un base GPTQ de 4-bit, porque soporta adaptadores LoRA en vLLM con los kernels Marlin; los formatos de 4-bit de microscaling no soportaban LoRA a inicios de 2026, así que quedan fuera hasta que lo hagan.

## Respuestas incorrectas

- "Un servidor por adaptador es más simple." Cada servidor sostendría su propia copia del modelo base y su propio pool; un base con adaptadores por solicitud comparte ambos, y las solicitudes para diferentes adaptadores pueden correr en el mismo lote.
- "Los límites por defecto están bien." Un adaptador por lote hace que las solicitudes para un segundo adaptador esperen, y un límite de proceso de 16 rechaza un adaptador de proceso 64; fija ambos desde los adaptadores que sirves.
- "Enciende la carga de adaptadores en runtime para que los operadores puedan agregar adaptadores sin un reinicio." La ruta de carga lee archivos desde un path que da quien llama, así que enciéndela solo cuando confíes en todo el que llama al servidor.
- "LoRA es gratis para la caché de prefijo porque el modelo base es el mismo." El adaptador cambia las claves y los valores, así que es parte del clave del bloque, y dos adaptadores nunca comparten bloques almacenados en caché.

## Enseñado en

[Serve many fine-tunes with multi-LoRA](../../../manuals/vllm-101/sections/3-7-serve-many-fine-tunes-with-multi-lora.md) da los flags y límites, [Prefix-friendly prompts](../../../manuals/sglang-101/sections/3-4-prefix-friendly-prompts.md) nota la llave del árbol, y [la lección de cuantización en producción](../../../phases/17-infrastructure-and-production/09-production-quantization/docs/en.md) empareja un base de 4-bit con adaptadores.