---
id: startup-oom-shared-gpu
title: Startup out of memory on a shared GPU
card: scenarios
kind: incident
level: 2
roles: [inference-engineer, applied-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, screen]
tags: [oom, startup, gpu-memory-utilization, max-model-len, shared-gpu, kv-pool]
minutes: 15
lessons: []
manuals: [vllm-101#s-fix-out-of-memory-at-startup, vllm-101#s-count-the-memory-before-you-pick-a-gpu, vllm-101#s-check-that-the-server-is-healthy, sglang-101#s-mem-fraction-static-and-startup-sizing]
practice: []
cheatsheet: [serving-engines-compared]
related: [inference-serving/kv-pool-users-fit]
updated: 2026-11-03
system:
  version: vLLM 0.31.0
  model: Qwen/Qwen3-8B
  hardware: the shared second L4 of a two-GPU node, with another team's processes on it
source:
  - manuals/vllm-101/capture/gpu/out-l4/livecheck-2026-10-22.txt
  - manuals/vllm-101/capture/gpu/incidents/l4-gpu1-vllm-maxlen-oom.txt
  - manuals/vllm-101/sections/2-2-fix-out-of-memory-at-startup.md
---

## Situación

Un engineer on-call despliega `Qwen/Qwen3-8B` con vLLM en la segunda L4 de un nodo. Otro equipo corre sus pods en esa GPU y sostiene parte de su memoria. El servidor se para antes de imprimir la línea del tamaño de cache KV, y el log termina con un `ValueError` que nombra un máximo de 40,960 tokens.

Un compañero ha visto el error antes y setea dos flags: `--gpu-memory-utilization 0.83`, para quedarse bajo la memoria que usa el otro equipo, y `--max-model-len 2928`, que matchea el pool de 2,928 tokens que quieren para un test. El servidor falla de nuevo, con casi el mismo mensaje. El engineer ahora quiere subir la fracción de memoria a 0.95 e intentarlo una vez más.

## Evidencia

- [el primer arranque, con la longitud máxima de modelo default](evidence/default-length-fails.txt)
- [el segundo arranque, con la longitud máxima seteada al tamaño del pool](evidence/tight-length-fails.txt)
- [un arranque en la misma GPU compartida que alcanzó la línea del pool](evidence/a-start-that-works.txt)
- [los tres fallos de arranque y la flag para cada uno](evidence/three-cases.txt)

## Preguntas

1. El error nombra 40,960 tokens. ¿De dónde viene ese número, y por qué un request a esa longitud decide si el servidor arranca?
2. El segundo intento seteo la longitud máxima al tamaño del pool y falló por 16 tokens. Explica la aritmética que muestra la línea del error.
3. En una GPU compartida, ¿qué describe la fracción de memoria, y por qué subirla es el primer movimiento equivocado?
4. ¿Qué línea de arranque prueba que un fix funcionó, y con qué la comparas?
5. Pon las tres flags en el orden en que las cambiarías, y nombra el texto del log que apunta a cada una.

## Recorrido

Lee el primer error desde el final. vLLM debe poder servir al menos un request a la longitud de secuencia máxima del modelo. Para este modelo esa longitud es 40,960 tokens, tomada de la config del modelo cuando nadie setea `--max-model-len`. Un request de esa longitud necesita 5.62 GiB de cache KV, y después de los pesos y el perfil de arranque solo 1.01 GiB estaba libre en esta tarjeta compartida. El mensaje incluso computa la respuesta: la longitud máxima de modelo estimada es 7,360 tokens. El servidor no falló porque la GPU sea demasiado pequeña para el modelo. Falló porque la longitud default es mucho más larga que cualquier request que el servicio enviará.

El segundo error es el mismo chequeo con un margen diferente. La línea de settings muestra `max_model_len` en 2,928, la fracción en 0.83 y un block override de 183 blocks de 16 tokens, que son 2,928 tokens. El chequeo compara un request de la longitud máxima con la memoria de cache KV que el perfil dejó, y esa memoria sostiene solo 2,912 tokens. Ambos lados se imprimen como 0.4 GiB, así que el chequeo falló por un pelo. Una longitud igual al pool que quieres no ayuda cuando el perfil deja menos memoria que ese pool.

El tercer listado es cómo luce el éxito en la misma tarjeta. Un modelo más pequeño arrancó con una fracción de 0.5, cargó 1.12 GiB de pesos, e imprimió las dos líneas que importan: `Available KV cache memory: 9.02 GiB` y `GPU KV cache size: 84,480 tokens`, con la concurrencia máxima para la longitud default en 2.06 veces. Esas dos líneas son la prueba de que un arranque alcanzó el pool. El último listado mapea los tres errores a tres flags. Un error sobre la longitud de secuencia máxima apunta a `--max-model-len`. Un error de que la memoria libre está abajo de la utilidad deseada apunta a `--gpu-memory-utilization`, o al otro proceso. Un CUDA out of memory durante el perfil o la captura de graphs apunta a los límites de batch o al tamaño de captura de graph.

## Resolución

El fix fue una flag, leída del error. Seteamos `--max-model-len 2048`, que cubre nuestros requests de 640 tokens, y el servidor arrancó. Luego lo subimos a 2,304 tokens para que los tests con prefijos de 2,048 tokens cayeran. En una GPU compartida la fracción y la longitud máxima trabajan juntas, y la longitud máxima es la que se baja primero, hasta el request más largo que el servicio realmente envía.

Subir la fracción a 0.95 habría estado mal dos veces. La fracción es un límite para una instancia vLLM sobre toda la memoria de la GPU, no una porción de lo que está libre cuando el servidor arranca, así que una fracción más alta en una tarjeta compartida reclama memoria que otro tenant ya sostiene. Y el primer error pidió 5.62 GiB para una longitud que ningún request necesita. Cuando dos instancias deben compartir una GPU con un pool conocido cada una, setea la cache en bytes con `--kv-cache-memory-bytes` en vez de eso. Después de cada cambio, arranca el servidor con `tee` en el log y hace grep de `GPU KV cache size`, luego compara el pool con el conteo desde la página de memoria.

## Desvíos

- "Sube la fracción de memoria hasta que arranque." La fracción es una porción de toda la GPU, no de la memoria libre. En una tarjeta compartida una fracción más alta reclama memoria que otro proceso sostiene, y el arranque puede fallar después en el perfil o el job del otro equipo puede fallar en vez de eso.
- "La GPU es demasiado pequeña para un modelo 8B." Los pesos cargaron. El chequeo que falló era para un request de 40,960 tokens, y el mensaje dijo que 7,360 tokens cabrían.
- "Setea la longitud máxima igual al pool." El segundo arranque hizo eso y falló por 16 tokens. El pool se cuenta en blocks de 16, y el chequeo de longitud necesita un poco de margen.
- "Usa el blocks override en producción para forzar el pool." El override no chequea que la memoria exista. Es una flag de test, y en una tarjeta compartida falla en el primer request que necesita la memoria.

## Generaliza

Un chequeo de arranque que falla en un límite es una pregunta sobre tu tráfico, no sobre tu hardware. Lee el número en el error, pregunta qué setting lo puso ahí y qué necesitan los requests reales, y cambia ese setting primero. En cualquier máquina compartida, una fracción de la memoria total es una promesa que los otros tenants no hicieron, así que prefiere límites que nombren los bytes exactos que quieres.

## Enseñado en

El manual de vLLM matchea cada error de arranque con una flag en [la página de out of memory en el arranque](../../../manuals/vllm-101/sections/2-2-fix-out-of-memory-at-startup.md), cuenta el pool en [la página de memoria](../../../manuals/vllm-101/sections/2-1-count-the-memory-before-you-pick-a-gpu.md) y lee las líneas de arranque en [la página de health](../../../manuals/vllm-101/sections/1-2-check-that-the-server-is-healthy.md), y el manual de SGLang muestra el mismo sizing de arranque en [su página de fracción de memoria](../../../manuals/sglang-101/sections/3-2-mem-fraction-static-and-startup-sizing.md).