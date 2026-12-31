---
id: request-400-max-tokens
title: A 400 for long answers
card: scenarios
kind: incident
level: 1
roles: [applied-ai-engineer, forward-deployed-ai-engineer, inference-engineer]
rounds: [screen, debugging]
tags: [http-400, max-tokens, max-model-len, kv-pool, support]
minutes: 15
lessons: []
manuals: [vllm-101#s-troubleshoot-by-symptom, vllm-101#s-count-the-memory-before-you-pick-a-gpu, vllm-101#s-fix-out-of-memory-at-startup]
practice: []
cheatsheet: []
related: [scenarios/startup-oom-shared-gpu]
updated: 2026-11-03
system:
  version: vLLM 0.31.0
  model: Qwen/Qwen3-0.6B
  hardware: la segunda L4 compartida de un nodo de dos GPU, con procesos de otro usuario encima
source:
  - manuals/vllm-101/capture/gpu/out-l4/livecheck-2026-10-22.txt
  - manuals/vllm-101/sections/7-1-troubleshoot-by-symptom.md
  - manuals/vllm-101/sections/2-1-count-the-memory-before-you-pick-a-gpu.md
  - manuals/vllm-101/sections/2-2-fix-out-of-memory-at-startup.md
---

## Situación

Un equipo de producto corre `Qwen/Qwen3-0.6B` en un servidor vLLM para una herramienta interna de escritura. Llega un ticket de soporte: "la API rechaza respuestas largas". El client configura `max_tokens` en 50000 para que el modelo nunca corte una respuesta corta, y cada solicitud de ese tipo vuelve como HTTP 400 de inmediato, antes de que streamee ningún token. Las solicitudes más cortos funcionan.

El ticket le pide al equipo de plataforma "apagar el límite". Lo tomas con el cuerpo del error, el registro de arranque del servidor y el manual.

## Evidencia

- [la respuesta que recibió el client](evidence/the-error.txt)
- [el pool y la longitud máxima de ese servidor al arrancar](evidence/the-pool-at-startup.txt)
- [un request que el servidor cortó en su propio cap](evidence/a-cut-answer.txt)
- [la entrada de troubleshooting para este status code](evidence/the-troubleshooting-entry.txt)
- [las cuatro opciones cuando el pool contiene muy pocos usuarios](evidence/four-ways-to-fit-more.txt)

## Preguntas

1. Lee el cuerpo del error. ¿Qué dos números compara, y qué parámetro nombra?
2. ¿De dónde saca el servidor el segundo número, y qué tiene que ver con el pool KV?
3. El ticket pide apagar el límite. ¿Cuáles son los dos fixes honestos, y quién hace cada cambio?
4. Un segundo ticket reporta el mismo status code, pero el mensaje nombra la longitud del prompt. ¿Qué es diferente, y cuál es el fix?

## Recorrido

1. **Lee el cuerpo.** El mensaje dice que `max_tokens=50000` no puede ser mayor que `max_model_len=40960`, y el campo `param` nombra `max_tokens`. El servidor checa los números de una solicitud antes de agendar nada, así que el 400 llega de inmediato y no se genera ningún token. El client pidió más output del que una solicitud puede contener.
2. **Lee las líneas de arranque.** El servidor derivó una solicitud más largo de 40,960 tokens desde la configuración del modelo, y dimensionó su pool a 84,480 tokens desde 9.02 GiB de memoria de caché KV. La segunda línea dice que 2.06 requests en la longitud completa caben a la vez. La longitud máxima es un presupuesto para una solicitud, y el pool es el presupuesto para todos. Una solicitud de 50,000 tokens de output excedería el primer presupuesto en un servidor vacío.
3. **Lee cómo se ve una respuesta cortada.** En la misma sesión de chequeo corrió una solicitud con `max_tokens` de 64, y el servidor lo detuvo con el finish reason `length`. Así es como un client aprende que una respuesta fue cortada: el flujo termina con `length` en vez de `stop`. Un `max_tokens` enorme no es la manera de evitar un corte; el finish reason es la manera de ver uno.
4. **Lee las dos formas del error.** La entrada de troubleshooting da ambas. Cuando los tokens del prompt más `max_tokens` exceden el límite, el mensaje nombra la longitud de contexto máxima del modelo y da los conteos. Cuando `max_tokens` solo está arriba del límite, el mensaje es el de este ticket. El fix es la misma pareja en ambos casos: un prompt más corto o un `max_tokens` más pequeño en el client, o una longitud máxima más grande en el servidor si el pool lo permite.
5. **Lee el orden de las opciones del lado del servidor.** El manual lista cuatro movimientos cuando el pool contiene muy pocos usuarios, en orden de costo, y el primero es bajar la longitud máxima al contexto más largo que envían los usuarios. La dirección de este ticket es la opuesta: subir el límite deja que un request tome una porción más grande del pool. La línea de arranque ya dijo que caben unos dos solicitudes de longitud completa. Un límite más grande significa menos usuarios a longitud completa, así que es una decisión medida, no un cierre de ticket.

## Resolución

El límite es un presupuesto, no un bug. El client pidió 50,000 tokens de salida en un servidor cuyo request más largo es de 40,960 tokens, y el servidor rechazó antes de cualquier trabajo. El fix del client es un `max_tokens` que el producto necesita, muy abajo del límite, y un chequeo del finish reason para que una respuesta cortada sea visible al usuario. Eso es lo que muestra el chequeo de 64 tokens: el servidor reporta `length` cuando corta.

El fix del servidor existe, y es condicional. Sube `--max-model-len` solo después de haber medido el prompt más largo más la respuesta que envían los usuarios, y solo si una solicitud a esa longitud aún cabe en el pool junto con los otros usuarios. En un pool de 84,480 tokens, cada paso arriba en el límite baja el conteo de solicitudes de longitud completa que caben, desde los 2.06 de la línea de arranque. El chequeo de arranque aplica la misma regla desde el otro lado: un servidor cuyo request de longitud completa no cabe se rehúsa a arrancar, como hizo el arranque de GPU compartida en el manual a 2,928 tokens cuando solo 2,912 cabían.

## Desvíos

- "Apaga el límite en el servidor." La longitud máxima es la cache KV que una solicitud puede tomar, y el pool la dimensiona. Sin ella una solicitud puede reclamar la mayor parte del pool y dejar sin nada a cada otro usuario.
- "Setea max_tokens exactamente al límite." Luego el prompt más la respuesta excede el contexto, y el servidor devuelve la otra forma del mismo 400, la que nombra los tokens del prompt.
- "Sube la longitud máxima hasta que el ticket se detenga." Un límite más largo significa menos requests que caben a la vez. Mide primero la solicitud real más largo, y comprueba que cabe en el pool.
- "Reintenta el request." Un 400 es un chequeo sobre los números en la solicitud, y el mismo request recibe la misma respuesta.

## Generaliza

Un 400 desde un servidor de modelo usualmente es un presupuesto que el operador fijó a propósito. Lee los dos números en el mensaje, encuentra qué lado es dueño de cada uno, y cambia el lado que está mal: la solicitud del client, o el límite medido del servidor. Nunca remuevas un límite para cerrar un ticket, y enseña a los clients a leer el finish reason en vez de pedir una respuesta sin límite.

## Enseñado en

El manual de vLLM lista este status code en [la página de troubleshooting](../../../manuals/vllm-101/sections/7-1-troubleshoot-by-symptom.md#una-petición-devuelve-http-400-sobre-la-longitud-máxima-de-contexto), ordena las opciones del lado del servidor en [la página de conteo de memoria](../../../manuals/vllm-101/sections/2-1-count-the-memory-before-you-pick-a-gpu.md#decide-qué-cambiar) y muestra el mismo presupuesto al arrancar en [la página de out-of-memory](../../../manuals/vllm-101/sections/2-2-fix-out-of-memory-at-startup.md#arregla-una-gpu-compartida).