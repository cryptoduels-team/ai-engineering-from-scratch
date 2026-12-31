# Incidentes y escenarios

Archivo generado por `node scripts/interviews/validate.js --write`. No lo edites a mano.

Investiga incidentes documentados en los manuales. Examina los registros uno por uno hasta dar con la causa.

| Escenario | Nivel | Sistema | Minutos |
|---|---|---|---|
| [Un pool al 5 %, y aun así el servidor murió](auto-fraction-oom-at-concurrency-32/README.md) | 1 Inicial | SGLang 0.5.22 with the MLX backend, una laptop con memoria unificada, compartida con los otros programas de una sesión de escritorio | 15 |
| [Un puerto publicado que respondía en un solo loopback](port-published-on-ipv4-only/README.md) | 1 Inicial | sbx v0.47.0, un Mac con el runtime de microVM | 15 |
| [Un 400 por respuestas largas](request-400-max-tokens/README.md) | 1 Inicial | vLLM 0.31.0, la segunda L4 compartida de un nodo de dos GPU, con procesos de otro usuario encima | 15 |
| [El sandbox se detuvo solo](the-sandbox-stopped-itself/README.md) | 1 Inicial | sbx v0.47.0, un Mac con el runtime de microVM | 15 |
| [Una flag del tracker que detuvo el run al inicio](tracker-without-a-group/README.md) | 1 Inicial | Miles main 08752a12 with its own SGLang 0.5.22 build, un GB10 con 128 GB de memoria unificada | 15 |
| [El trainer rechaza el nombre de la atención](trainer-rejects-the-attention-backend/README.md) | 1 Inicial | Miles main 08752a12 with its own SGLang 0.5.22 build, un GB10 con 128 GB de memoria unificada | 15 |
| [Un apagado que reintentaba un cancel indefinidamente](cancel-a-finished-task/README.md) | 2 Intermedio | A2A 1.0.1 with the manual's capture kit (the test-runner, code-reviewer and deployer agents), una máquina, localhost, sin red | 20 |
| [Un prefill chunk más grande que no se inició](chunked-prefill-8192-graph-oom/README.md) | 2 Intermedio | SGLang 0.5.22, una L4, la primera GPU de un nodo de dos GPU | 20 |
| [Un arranque en frío de cinco minutos en el GB10](cold-start-on-gb10/README.md) | 2 Intermedio | vLLM 0.31.0 in its release container, un GB10 con 128 GB de memoria unificada | 15 |
| [Dos rechazos, dos redacciones, un archivo de agente](denied-by-policy-or-by-the-user/README.md) | 2 Intermedio | docker-agent v1.149.0 and sbx v0.47.0, un Mac, sin GPU | 20 |
| [El draft que declaró 2048 posiciones](eagle3-draft-refused-context-length/README.md) | 2 Intermedio | SGLang 0.5.22, un GB10 con memoria unificada, y una L4 como segunda máquina | 20 |
| [Cinco llamadas idénticas y una ejecución que se terminó a sí misma](five-identical-calls/README.md) | 2 Intermedio | docker-agent v1.149.0 and sbx v0.47.0, un Mac, sin GPU | 20 |
| [FP8 vació la cola con 64 usuarios](fp8-cleared-the-queue-at-64-users/README.md) | 2 Intermedio | SGLang 0.5.22, una L4 con 24 GB de memoria | 20 |
| [Una fracción del engine de 0.02 y un rollout seis veces más lento](fraction-too-low-six-times-slower/README.md) | 2 Intermedio | Miles main 08752a12 with its own SGLang 0.5.22 build, un GB10 con 128 GB de memoria unificada | 20 |
| [CUDA graphs desactivados para arrancar más rápido](graphs-off-to-start-faster/README.md) | 2 Intermedio | SGLang 0.5.22, un GB10 con 128 GB de memoria unificada | 20 |
| [Sondas de salud que añaden carga](health-probes-add-load/README.md) | 2 Intermedio | SGLang 0.5.22 against vLLM 0.31.0, una L4 con 24 GB de memoria | 15 |
| [Una denegación implícita que parecía una caída del servicio](implicit-deny-looked-like-an-outage/README.md) | 2 Intermedio | sbx v0.47.0, un Mac con el runtime de microVM | 20 |
| [A los seis pasos, ¿está aprendiendo el run?](is-it-learning-read-ten-steps/README.md) | 2 Intermedio | Miles main 08752a12 with its own SGLang 0.5.22 build, un GB10 con 128 GB de memoria unificada | 20 |
| [Un kit desde un registro local, tres rechazos](kit-from-a-local-registry/README.md) | 2 Intermedio | sbx v0.47.0, un Mac con el runtime de microVM | 20 |
| [Cuatro arranques fallidos tras un pip install](pip-install-four-failed-starts/README.md) | 2 Intermedio | SGLang 0.5.22 from pip, and vLLM 0.31.0 from a uv install, un nodo con dos GPU L4, un driver de NVIDIA y sin CUDA toolkit | 20 |
| [Una hora de polling a una tarea que nos esperaba](polling-a-parked-task/README.md) | 2 Intermedio | A2A 1.0.1 with the manual's capture kit (the test-runner, code-reviewer and deployer agents), una máquina, localhost, sin red | 20 |
| [El radix cache desactivado por previsibilidad](radix-cache-off-for-predictability/README.md) | 2 Intermedio | SGLang 0.5.22, with vLLM 0.31.0 as the second engine, un GB10 con 128 GB de memoria unificada, y una L4 con 24 GB de memoria | 20 |
| [Un ID de solicitud que abre el prompt](request-id-at-prompt-start/README.md) | 2 Intermedio | SGLang 0.5.22, una L4 con 24 GB de memoria, y un GB10 como segunda máquina | 15 |
| [Un run reanudado que comenzó desde el paso 0 en silencio](resume-that-started-fresh/README.md) | 2 Intermedio | Miles main 08752a12 with its own SGLang 0.5.22 build, un GB10 con 128 GB de memoria unificada | 20 |
| [Un error de importación de reward y un run que nunca se detuvo](reward-module-not-found-run-hangs/README.md) | 2 Intermedio | Miles main 08752a12 with its own SGLang 0.5.22 build, un GB10 con 128 GB de memoria unificada | 20 |
| [Una actualización gradual que descartó todas las respuestas en curso](sigterm-to-the-process-group/README.md) | 2 Intermedio | SGLang 0.5.22 on its MLX path, una laptop con memoria unificada, que no captura CUDA graphs | 20 |
| [Out of memory al arrancar en una GPU compartida](startup-oom-shared-gpu/README.md) | 2 Intermedio | vLLM 0.31.0, la segunda L4 compartida de un nodo de dos GPU, con procesos de otro equipo encima | 15 |
| [Un error, dos códigos de estado](task-not-found-in-two-bindings/README.md) | 2 Intermedio | A2A 1.0.1 with the manual's capture kit (the test-runner, code-reviewer and deployer agents), una máquina, localhost, sin red | 20 |
| [La clave en el log era un placeholder](the-key-that-was-a-placeholder/README.md) | 2 Intermedio | sbx v0.47.0, un Mac con el runtime de microVM | 20 |
| [Un throttling térmico que invalidó un test A/B](thermal-throttle-voided-ab-test/README.md) | 2 Intermedio | SGLang 0.5.22, una L4 con 24 GB de memoria, en un nodo cuya segunda L4 corría otros inquilinos | 20 |
| [¿Qué parte falló, el motor o la entrada?](which-side-failed-the-engine-or-the-input/README.md) | 2 Intermedio | rea 6.7.0 at 27dc42d with the Ghidra provider, un Mac aarch64 | 20 |
| [Una alerta en una línea de driver que activó el pager nueve veces](alert-on-the-driver-line/README.md) | 3 Avanzado | SGLang 0.5.22, un GB10 con 121.7 GiB de memoria unificada, compartida con otros usuarios | 25 |
| [Una lista vacía que un agente leyó como none](an-empty-list-is-not-none/README.md) | 3 Avanzado | rea 6.7.0 at 27dc42d with the Ghidra provider, un Mac aarch64 | 25 |
| [Una tarjeta que decía producción](card-changed-in-transit/README.md) | 3 Avanzado | A2A 1.0.1 with the manual's capture kit (the test-runner, code-reviewer and deployer agents), una máquina, localhost, sin red | 25 |
| [Un rollout engine muerto y un watchdog que mata](dead-engine-and-watchdog/README.md) | 3 Avanzado | Miles main 08752a12 with its own SGLang 0.5.22 build, un GB10 con 128 GB de memoria unificada | 25 |
| [Una división del benchmark que contaba los fallos como victorias](disaggregated-benchmark-false-success/README.md) | 3 Avanzado | SGLang 0.5.22 with the mooncake_tcp transfer backend, dos L4 en un nodo, la segunda compartida con otro equipo | 20 |
| [Un stream caído ejecutó la suite dos veces](dropped-stream-resent-the-message/README.md) | 3 Avanzado | A2A 1.0.1 with the manual's capture kit (the test-runner, code-reviewer and deployer agents), una máquina, localhost, sin red | 25 |
| [Dos evaluaciones fallidas que nunca se ejecutaron](eval-failed-with-zero-cost/README.md) | 3 Avanzado | docker-agent v1.149.0 and sbx v0.47.0, un Mac, sin GPU | 25 |
| [Una verificación de agente inestable que comparó las sesiones equivocadas](first-divergence-at-turn-zero/README.md) | 3 Avanzado | docker-agent v1.149.0 and sbx v0.47.0, un Mac, sin GPU | 25 |
| [El KV cache de FP8 se escala en silencio a 1.0](fp8-kv-scale-silently-one/README.md) | 3 Avanzado | vLLM 0.31.0, una L4 con 24 GB de memoria | 20 |
| [El codo de la carga y el límite que lo empeoró](load-knee-and-admission-cap/README.md) | 3 Avanzado | vLLM 0.31.0 against SGLang 0.5.22, una L4 con 24 GB de memoria; el primer sweep corrió al reloj completo, y las repeticiones fijaron el reloj SM en 900 MHz | 25 |
| [La brecha de logprob que saltó al cambiar de motor](logprobs-after-top-p/README.md) | 3 Avanzado | SGLang 0.5.22 and vLLM 0.31.0 as rollout engines, with Miles main 08752a12, la segunda L4 compartida de un nodo de dos GPU, sin bloqueo de reloj | 25 |
| [Más carga dio un primer token más rápido](prefix-cache-inflated-benchmark/README.md) | 3 Avanzado | SGLang 0.5.22, un GB10 (DGX Spark) | 25 |
| [Ray detiene el trainer en memoria unificada](ray-oom-unified-memory/README.md) | 3 Avanzado | Miles main 08752a12 with its own SGLang 0.5.22 build, un GB10 con 128 GB de memoria unificada | 20 |
| [Una base de datos de solo lectura en un montaje de lectura y escritura](readonly-database-inside-the-sandbox/README.md) | 3 Avanzado | sbx v0.47.0 and docker-agent v1.149.0 on the host, with the main build of docker-agent inside the template, un Mac con el runtime de microVM | 25 |
| [Una aceleración de RL que no fue un efecto](rl-experiment-hygiene/README.md) | 3 Avanzado | Miles main 08752a12 with its own SGLang 0.5.22 build, un GB10 con 128 GB de memoria unificada, con un guardia térmico que pausa la corrida a 84 C | 25 |
| [Thrashing de LRU en un pool pequeño, y luego un crash](small-pool-lru-thrash/README.md) | 3 Avanzado | SGLang 0.5.22, la segunda L4 compartida de un nodo de dos GPU, sin bloqueo de reloj | 25 |
| [Especulación elegida a partir de prompts aleatorios](speculation-chosen-on-random-prompts/README.md) | 3 Avanzado | SGLang 0.5.22, una L4 con 24 GB de memoria, reloj SM fijado en 900 MHz | 25 |
| [Profundidad de especulación frente al tamaño de batch](speculation-depth-vs-batch/README.md) | 3 Avanzado | vLLM 0.31.0 and SGLang 0.5.22, una L4 con 24 GB de memoria, reloj SM fijado en 900 MHz, y un GB10 como segunda máquina | 25 |
| [Con temperatura 0 aún dio dos respuestas](temperature-zero-two-answers/README.md) | 3 Avanzado | SGLang 0.5.22 and vLLM 0.31.0, un GB10 con 128 GB de memoria unificada, y la segunda L4 compartida de un nodo de dos GPU | 25 |
| [El paralelismo de tensores se negó, el paralelismo de datos se quedó sin trabajo](tp2-refused-then-dp2-starved/README.md) | 3 Avanzado | SGLang 0.5.22, un nodo con dos GPU L4, la segunda compartida con pods de otro equipo | 25 |
| [Dos clientes, dos números, un servidor](two-clients-two-numbers/README.md) | 3 Avanzado | vLLM 0.31.0, measured by the SGLang 0.5.22 client and by vllm bench serve, la segunda L4 compartida de un nodo de dos GPU, con throttling pero estable entre 420 y 495 MHz | 25 |
| [Longitudes de prompt uniformes que ocultaron el stall](uniform-prompts-hid-the-stall/README.md) | 3 Avanzado | vLLM 0.31.0 against SGLang 0.5.22, una L4 con 24 GB de memoria | 25 |
| [Una puntuación de conformidad del 32,3 %](conformance-score-of-32-percent/README.md) | 4 Principal | A2A 1.0.1 with the manual's capture kit (the test-runner, code-reviewer and deployer agents), una máquina, localhost, sin red | 30 |
| [La evaluación que detuvo la ejecución antes del paso 0](eval-at-step-zero-503/README.md) | 4 Principal | Miles main 08752a12 with its own SGLang 0.5.22 build, un GB10 con 128 GB de memoria unificada | 30 |
| [Un código de salida cero que no fue un aprobado](exit-zero-was-not-a-pass/README.md) | 4 Principal | rea 6.7.0 at 27dc42d with the Ghidra provider, un Mac aarch64 | 30 |
| [Una salvaguarda de memoria pausó el scheduler a mitad del arranque](memory-guard-paused-the-scheduler/README.md) | 4 Principal | SGLang 0.5.22, un GB10 con memoria unificada, un escritorio que otros usuarios comparten | 30 |
| [Una función reconstruida que era plausible, no igual](plausible-is-not-equal/README.md) | 4 Principal | rea 6.7.0 at 27dc42d with the Ghidra provider, un Mac aarch64 | 30 |
| [Un barrido de tasa que nunca alcanzó el estado estacionario](rate-sweep-never-reached-steady-state/README.md) | 4 Principal | vLLM 0.31.0 and SGLang 0.5.22, una L4 con 24 GB de memoria | 30 |
| [Tres reinicios en un día bajo carga de RL](three-reboots-in-one-day/README.md) | 4 Principal | Miles main 08752a12 with its own SGLang 0.5.22 build, un GB10 con 128 GB de memoria unificada, una máquina de escritorio con una corrida RL de 48 pasos | 30 |

[Todas las fichas](../README.md)
