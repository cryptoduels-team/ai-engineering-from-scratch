---
id: when-to-split-prefill-and-decode
title: When prefill-decode disaggregation pays
card: inference-serving
kind: design
level: 3
roles: [inference-engineer]
rounds: [system-design, design-review]
tags: [disaggregation, kv-transfer, p99-itl, router, prefill]
minutes: 12
lessons: []
manuals: [vllm-101#s-split-prefill-and-decode, sglang-101#s-prefill-decode-disaggregation]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

Tus usuarios de chat ven un stream suave hasta que alguien pega un documento largo, y entonces cada stream se pausa mientras el servidor lo prefillea. Un colega propone la disagregación prefill-decode: servidores de prefill separados y servidores de decode. ¿Cuándo rinde esa partición, qué no hace, y cómo decidirías?

## Respuesta corta

Parte el prefill del decode cuando el problema medido es la cola de la latencia inter-token y los prompts largos la causan, porque un servidor de prefill entonces nunca comparte un paso con un stream. No sube el throughput: la documentación lo dice, cuesta una transferencia KV por cada request más más servidores y un router, y un estudio de 2025 encontró que aun la ganancia de la cola depende de la carga y del path que mueve la caché. Decide con una medición: un servidor primero, luego copias detrás de un gateway, y la partición al final, comparada con las mismas GPUs corriendo como servidores planos a tu carga real.

## Respuesta completa

### Lo que resuelve y lo que no

En un servidor un prompt largo comparte cada paso con los streams en corrida, y cada stream espera un poco más largo por su siguiente token. El chunked prefill hace la pausa más corta pero no puede quitarla. Dos tipos de servidor la quitan: un servidor de prefill computa el prompt y construye su KV caché, y un servidor de decode recibe esa caché y escribe la respuesta.

La documentación de vLLM dice que el prefill disagregado no sube el throughput. Da control sobre el primer token y el stream como dos números separados, y controla la cola de la latencia inter-token. Aun esa ganancia es una condición, no un default: el estudio que comparó servidores partidos con servidores que corren ambas etapas encontró que depende de la carga de requests y del path que mueve la caché.

### Cómo se mueve la caché

En SGLang el gateway inicia cada intercambio. Escoge un servidor de prefill y un servidor de decode, agrega el host y el puerto de bootstrap del servidor de prefill y un room number aleatorio de 63 bits, y envía el mismo request a ambos. El servidor de decode reserva slots KV y publica sus direcciones. El servidor de prefill corre un prefill normal y escribe las páginas KV directo en esos slots, un write RDMA de un solo lado con el backend de transferencia default, o sobre TCP en un cluster sin tarjetas RDMA. El servidor de decode ve terminar la transferencia y agrega el request a su batch en corrida. Cada transferencia pasa por bootstrapping, espera, transferencia y éxito, y cualquier etapa puede fallar. El puerto de bootstrap usa por defecto 8998, ambos timeouts a 300 segundos, y el conteo de la cola de transferencia a 4.

En vLLM cada servidor recibe un KV connector y un rol, `kv_producer` o `kv_consumer`, y el connector común necesita una librería que el wheel no instala, pineada en 1.4.1. Un router envía cada request primero al servidor de prefill, lee los parámetros de transferencia desde su respuesta, y envía el request al servidor de decode con ellos. Si una transferencia falla, la política default falla el request; `kv_load_failure_policy` fijada a `recompute` computa el prompt de nuevo en el servidor de decode en su lugar.

Nunca envíes un request directo a un servidor de rol. El scheduler assertea que exista un bootstrap room y te dice que uses el router.

### El orden para decidir

1. Mide el TTFT y la latencia inter-token en un servidor con un benchmark que mezcle prompts largos y cortos.
2. Agrega copias de paralelismo de datos detrás de un gateway, y mide otra vez.
3. Parte solo cuando la cola inter-token aún sube cuando llegan prompts largos, y compara la partición con las mismas GPUs como servidores planos a tu carga real.

### Dimensiona los dos lados

Los prompts largos con respuestas cortas necesitan más capacidad de prefill. Los prompts cortos con respuestas largas necesitan más capacidad de decode. Una prueba en ocho GPUs encontró que a alta concurrencia un servidor de prefill por tres servidores de decode ganó cada métrica, mientras a baja concurrencia tres a uno y dos a dos dieron un mejor primer token. Muestra la dirección, no tu proporción. Mide el primer token y el stream en cada lado y mueve un servidor a la vez.

### Lo que salió mal para otros equipos

- Un par con un servidor de prefill y uno de decode tuvo un primer token más alto que un servidor plano con la misma partición de GPUs. Una librería de transferencia vieja era la causa, y una actualización lo arregló. Sin la baseline de servidor único nadie lo habría sabido.
- A 64 requests concurrentes un setup registró muchos bootstrap failures y `Aborted by AbortReq` en el lado de prefill, mientras 4 a 7 requests concurrentes funcionaban. El timeout del router para el cliente de prefill era demasiado corto, y un arreglo posterior lo alargó. La regla: un abort significa que el cliente o el router abortó, así que comprueba timeouts antes de sospechar de la transferencia.
- Con el overlap scheduler encendido, un despliegue vio el throughput subir cerca de 10 por ciento y el primer token empeorar mucho, porque la transferencia KV esperaba al siguiente launch de kernel; su arreglo fue un flag que el manual no pudo encontrar en la versión pineada.

### Qué vigilar tras la partición

Los contadores bootstrap-failed y transfer-failed deben quedarse planos. Los gauges de latencia y velocidad de transferencia muestran el costo de cada movimiento. Los gauges de pre-asignación y cola de transferencia de decode muestran requests que esperan memoria o una transferencia. En cada benchmark, lee los tokens de output retokenizados antes que el throughput.

## Seguimientos

- **Nivel 3:** En las mismas GPUs, el primer token del par partido llega más tarde que el del servidor plano. ¿Qué sospechas primero? Esperado: el path de transferencia, una librería de transferencia vieja o un timeout del router; un incidente lo arregló con una actualización, y solo la baseline de servidor único mostró que la partición lo empeoró.
- **Nivel 3:** El prefill registra aborts con una carga de 64 usuarios y funciona con 4 a 7. ¿Dónde está la falla? Esperado: en los timeouts del router o del cliente, que abortaron requests que aún corrían, no en la transferencia; un arreglo posterior alargó el timeout del router.
- **Nivel 4:** ¿Cómo escoges la proporción de servidores de prefill a decode? Esperado: desde tus largos de prompt y de respuesta y tu concurrencia; los prompts largos con respuestas cortas necesitan más prefill y la inversa más decode; una prueba encontró que un prefill por tres servidores de decode ganó a alta concurrencia y tres a uno o dos a dos dieron un mejor primer token a baja concurrencia, así que mide ambos lados y mueve un servidor a la vez.

## Respuestas incorrectas

- "La disagregación sube el throughput." La documentación dice que no; da control sobre el primer token y el stream como dos números y cuesta una transferencia KV por request y más servidores.
- "Envía los requests directo al servidor de decode para saltarte el router." El scheduler assertea que exista un bootstrap room y te dice que envíes los requests al router; el room es cómo los dos servidores se encuentran la mitad de uno entre sí.
- "Una transferencia fallida cae a un prefill normal." La política default de vLLM falla el request; fija la política de falla a recompute si quieres que el servidor de decode compute el prompt de nuevo.
- "El chunked prefill ya resuelve esto." Hace la pausa más corta pero no puede quitarla, porque el chunk aun comparte el paso con los decodes en corrida; la partición remueve el compartir al costo de una transferencia y un segundo set de fallas.

## Enseñado en

[Split prefill and decode](../../../manuals/vllm-101/sections/6-3-split-prefill-and-decode.md) y [la sección de disagregación de SGLang](../../../manuals/sglang-101/sections/6-3-prefill-decode-disaggregation.md) cubren el setup, los límites y los incidentes.