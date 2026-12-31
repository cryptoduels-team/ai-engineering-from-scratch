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

Tus usuarios de chat ven un flujo suave hasta que alguien pega un documento largo, y entonces cada stream se pausa mientras el servidor lo prefillea. Un colega propone la disagregación prefill-decode: servidores de precarga separados y servidores de decodificación. ¿Cuándo rinde esa partición, qué no hace, y cómo decidirías?

## Respuesta corta

Separa la precarga de la decodificación cuando el problema medido es la cola de la latencia entre tokens y los prompts largos la causan, porque un servidor de precarga entonces nunca comparte un paso con un flujo. No sube el rendimiento: la documentación lo dice, cuesta una transferencia KV por cada solicitud más servidores y un enrutador, y un estudio de 2025 encontró que aun la ganancia de la cola depende de la carga y del path que mueve la caché. Decide con una medición: un servidor primero, luego copias detrás de un gateway, y la partición al final, comparada con las mismas GPUs corriendo como servidores planos a tu carga real.

## Respuesta completa

### Lo que resuelve y lo que no

En un servidor un prompt largo comparte cada paso con los flujos en corrida, y cada stream espera un poco más por su siguiente token. El procesamiento del prompt por bloques hace la pausa más corta pero no puede quitarla. Dos tipos de servidor la quitan: un servidor de precarga computa el prompt y construye su caché KV, y un servidor de decodificación recibe esa caché y escribe la respuesta.

La documentación de vLLM dice que el procesamiento inicial del prompt disagregado no sube el rendimiento. Da control sobre el primer token y el flujo como dos números separados, y controla la cola de la latencia entre tokens. Aun esa ganancia es una condición, no un valor predeterminado: el estudio que comparó servidores partidos con servidores que corren ambas etapas encontró que depende de la carga de solicitudes y del path que mueve la caché.

### Cómo se mueve la caché

En SGLang el gateway inicia cada intercambio. Escoge un servidor de precarga y un servidor de decodificación, agrega el host y el puerto de bootstrap del servidor de precarga y un número de room aleatorio de 63 bits (el identificador con el que se emparejan los dos servidores), y envía la misma solicitud a ambos. El servidor de decodificación reserva slots KV y publica sus direcciones. El servidor de precarga corre un paso de precarga normal y escribe las páginas KV directo en esos slots, un write RDMA de un solo lado con el backend de transferencia por defecto, o sobre TCP en un cluster sin tarjetas RDMA. El servidor de decodificación ve terminar la transferencia y agrega la solicitud a su lote en corrida. Cada transferencia pasa por bootstrapping, espera, transferencia y éxito, y cualquier etapa puede fallar. El puerto de bootstrap usa por defecto 8998, ambos timeouts a 300 segundos, y el conteo de la cola de transferencia a 4.

En vLLM cada servidor recibe un KV connector y un rol, `kv_producer` o `kv_consumer`, y el connector común necesita una librería que el wheel no instala, fijada en 1.4.1. Un enrutador envía cada solicitud primero al servidor de precarga, lee los parámetros de transferencia desde su respuesta, y envía la solicitud al servidor de decodificación con ellos. Si una transferencia falla, la política por defecto falla la solicitud; `kv_load_failure_policy` fijada a `recompute` computa el prompt de nuevo en el servidor de decodificación en su lugar.

Nunca envíes una solicitud directo a un servidor de rol. El planificador verifica con un assert que exista un room de bootstrap y te indica que uses el enrutador.

### El orden para decidir

1. Mide el TTFT y la latencia entre tokens en un servidor con un ensayo de rendimiento que mezcle prompts largos y cortos.
2. Agrega copias de paralelismo de datos detrás de un gateway, y mide otra vez.
3. Parte solo cuando la cola inter-token aún sube cuando llegan prompts largos, y compara la partición con las mismas GPUs como servidores planos a tu carga real.

### Dimensiona los dos lados

Los prompts largos con respuestas cortas necesitan más capacidad de precarga. Los prompts cortos con respuestas largas necesitan más capacidad de decodificación. Una prueba en ocho GPUs encontró que a alta concurrencia un servidor de precarga por tres servidores de decodificación ganó cada métrica, mientras a baja concurrencia tres a uno y dos a dos dieron un mejor primer token. Muestra la dirección, no tu proporción. Mide el primer token y el flujo en cada lado y mueve un servidor a la vez.

### Lo que salió mal para otros equipos

- Un par con un servidor de precarga y uno de decodificación tuvo un primer token más alto que un servidor plano con la misma partición de GPUs. Una librería de transferencia vieja era la causa, y una actualización lo arregló. Sin la referencia de servidor único nadie lo habría sabido.
- A 64 solicitudes simultáneas un setup registró muchos bootstrap failures y `Aborted by AbortReq` en el lado de precarga, mientras 4 a 7 solicitudes simultáneas funcionaban. El tiempo de espera del enrutador para el cliente de precarga era demasiado corto, y un arreglo posterior lo alargó. La regla: un abort significa que el cliente o el enrutador abortó, así que comprueba timeouts antes de sospechar de la transferencia.
- Con el overlap scheduler encendido, un despliegue vio el rendimiento subir cerca de 10 por ciento y el primer token empeorar mucho, porque la transferencia KV esperaba al siguiente launch de kernel; su arreglo fue una opción que el manual no pudo encontrar en la versión fijada.

### Qué vigilar tras la partición

Los contadores bootstrap-failed y transfer-failed deben quedarse planos. Los gauges de latencia y velocidad de transferencia muestran el costo de cada movimiento. Los gauges de pre-asignación y cola de transferencia de decodificación muestran solicitudes que esperan memoria o una transferencia. En cada prueba de rendimiento, lee los tokens retokenizados antes que el rendimiento.

## Seguimientos

- **Nivel 3:** En las mismas GPUs, el primer token del par partido llega más tarde que el del servidor plano. ¿Qué sospechas primero? Esperado: el path de transferencia, una librería de transferencia vieja o un tiempo de espera del enrutador; un incidente lo arregló con una actualización, y solo la referencia de servidor único mostró que la partición lo empeoró.
- **Nivel 3:** El procesamiento inicial del prompt registra aborts con una carga de 64 usuarios y funciona con 4 a 7. ¿Dónde está la falla? Esperado: en los tiempos de espera del enrutador o del cliente, que abortaron solicitudes que aún corrían, no en la transferencia; un arreglo posterior alargó el tiempo de espera del enrutador.
- **Nivel 4:** ¿Cómo escoges la proporción de servidores de precarga a decodificación? Esperado: desde tus largos de prompt y de respuesta y tu concurrencia; los prompts largos con respuestas cortas necesitan más precarga y la inversa más decodificación; una prueba encontró que un paso de precarga por tres servidores de decodificación ganó a alta concurrencia y tres a uno o dos a dos dieron un mejor primer token a baja concurrencia, así que mide ambos lados y mueve un servidor a la vez.

## Respuestas incorrectas

- "La disagregación sube el throughput." La documentación dice que no; da control sobre el primer token y el flujo como dos números y cuesta una transferencia KV por solicitud y más servidores.
- "Envía las solicitudes directo al servidor de decode para saltarte el router." El planificador verifica con un assert que exista un room de bootstrap y te indica que envíes las solicitudes al enrutador; el room es cómo los dos servidores se encuentran la mitad de uno entre sí.
- "Una transferencia fallida cae a un prefill normal." La política por defecto de vLLM falla la solicitud; fija la política de falla a recompute si quieres que el servidor de decodificación compute el prompt de nuevo.
- "El chunked prefill ya resuelve esto." Hace la pausa más corta pero no puede quitarla, porque el fragmento aun comparte el paso con los decodes en corrida; la partición elimina el compartir al costo de una transferencia y un segundo set de fallas.

## Enseñado en

[Split prefill and decode](../../../manuals/vllm-101/sections/6-3-split-prefill-and-decode.md) y [la sección de disagregación de SGLang](../../../manuals/sglang-101/sections/6-3-prefill-decode-disaggregation.md) cubren el setup, los límites y los incidentes.