---
id: sigterm-to-the-process-group
title: A rolling update that dropped every running answer
card: scenarios
kind: incident
level: 2
roles: [inference-engineer, forward-deployed-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, design-review]
tags: [shutdown, sigterm, drain, rolling-update, kubernetes, grace-period]
minutes: 20
lessons: [phases/17-infrastructure-and-production/23-sre-for-ai]
manuals: [sglang-101#s-operating-sglang]
practice: []
cheatsheet: [sre-for-ai, sglang-serving]
related: [scenarios/health-probes-add-load]
updated: 2026-11-03
system:
  version: SGLang 0.5.22 on its MLX path
  model: mlx-community/Qwen3-0.6B-4bit
  hardware: una laptop con memoria unificada, que no captura CUDA graphs
source:
  - manuals/sglang-101/capture/out/server-default.log
  - manuals/sglang-101/capture/out/shutdown-exploratory.log
  - manuals/sglang-101/capture/out/shutdown-exploratory.txt
  - manuals/sglang-101/sections/7-1-operating-sglang.md
---

## Situación

Un equipo de plataforma despliega pods SGLang con un rolling update. El container arranca el servidor a través de un script wrapper pequeño. Cuando el orquestador pide al pod que se pare, el wrapper reenvía la señal que recibe a todo su grupo de procesos. Cada deploy produce una ráfaga de solicitudes fallidos. Los usuarios que estaban en medio de una respuesta reciben un flujo roto, y el log de pod de cada servidor detenido reporta un crash, aunque nada estaba mal con el modelo.

El ingeniero on-call lee el final de un log y encuentra el crash en él. El equipo tiene dos propuestas: subir el grace period para terminación de 30 s a cinco minutos, y agregar un reintento en el gateway para los flujos rotos. Revisas la evidencia antes de que salga cualquiera de los dos cambios.

## Evidencia

- [el final del log de un servidor detenido, como lo leyó el equipo](evidence/group-signal.txt)
- [lo que hace el servidor en un SIGTERM a su proceso principal](evidence/how-the-drain-works.txt)
- [un SIGTERM al proceso principal solo, con un request corriendo](evidence/main-process-signal.txt)
- [el request completa y el servidor sale](evidence/drain-finishes.txt)
- [lo que vio el client a través del drain](evidence/what-the-client-saw.txt)
- [las dos salidas que se saltan el drain, y la regla del grace period](evidence/two-exits-skip-the-drain.txt)

## Preguntas

1. El registro indica que un subprocess crashed con exit code -15. ¿Qué es ese exit code, y quién lo envió?
2. Lee la descripción del drain. ¿Qué proceso debe recibir la señal, y qué pasa con el health endpoint mientras el drain corre?
3. El segundo capture envía la señal a un proceso mientras un request corre. Traza la solicitud desde la señal hasta el exit code.
4. Se propuso un grace period más largo. ¿Qué decide el valor correcto, y por qué el límite de output viene primero?
5. Nombra las dos maneras en que un servidor se salta el drain, y la trampa de la variable de entorno en esta versión.

## Recorrido

1. **Lee el exit code.** Un exit code negativo es un número de señal, y 15 es SIGTERM. En el primer listado el padre registra que recibió SIGTERM y empieza a drenar, y en el mismo segundo su hijo scheduler muere de la misma señal. Dos procesos no reciben una señal en el mismo instante a menos que el emisor haya dirigido al grupo. El wrapper hizo eso. El planificador murió primero, el padre encontró un hijo muerto, tomó el path de crash, durmió 5 segundos para diagnósticos y mató el árbol. Cada solicitud en corrida murió con el planificador. El crash en el log es el síntoma del wrapper, no una falla en el servidor.
2. **Lee quién es dueño del drain.** El manual describe el path. En SIGTERM el servidor HTTP configura `gracefully_exit`, y `/health` comienza a responder 503. Un watchdog en el tokenizador manager comprueba el flag cada 5 s y registra los requests restantes cada 5 s hasta que ninguno remaina. Luego envía `ShutdownReq` a los schedulers y les da 15 s para salir antes de matarlos. El drain vive en el proceso principal. Un planificador que recibe la señal él mismo nunca recibe la shutdown request, así que el drain no puede comenzar.
3. **Lee la parada limpia.** En el segundo capture, la probe envió SIGTERM al proceso del servidor solo mientras corría una solicitud de 3000 tokens. Los lotes de decode continúan después de la línea de señal, y un segundo después el registro indica que un health check llegó durante el shutdown y devolvió 503. Ese 503 es lo que el orquestador necesita: deja de enviar tráfico aquí, el pod se va. Diez segundos después el request devuelve 200, el watchdog registra cero requests restantes, y el proceso del servidor termina.
4. **Lee lo que vio el client.** Health 200 antes de la señal, 503 durante el drain, el request completo con los 3000 tokens y el finish reason `length` después de 14.2 s, y un exit code de 0. Nada se perdió, y el servidor se fue unos trece segundos después de la señal.
5. **Lee las dos salidas que se saltan el drain.** Un servidor que ya está `UnHealthy` sale de inmediato, y también un servidor con `SGL_FORCE_SHUTDOWN` set. El módulo de entorno declara el nombre nuevo `SGLANG_FORCE_SHUTDOWN`, y su código de compatibilidad copia nombres viejos a nuevos solo, así que el watchdog en esta versión aún lee el nombre viejo. Configurar solo el nombre nuevo no hace nada. El manual leyó esto en el código, no lo corrió, y lo llama un bug probable. El mismo listado da la regla para el grace period: más largo que una solicitud en el límite de salida, y una respuesta de 32K tokens a 30 tokens por segundo necesita más de 18 minutos.

## Resolución

El wrapper fue el incidente. Convirtió un SIGTERM en una señal para cada proceso, el planificador murió antes de que el padre pudiera drenar, y el padre reportó un crash que no causó. El fix es hacer de `sglang serve` el proceso principal del container, con `exec` en el script o como el entrypoint, para que la señal del orquestador alcance al servidor solo. El capture es la prueba: con la señal enviada a un proceso, la solicitud de 3000 tokens terminó, `/health` devolvió 503 durante el drain, y el exit code fue 0.

Luego dimensiona la parada. Cap `max_tokens` primero, y configura el grace period más largo que una solicitud en ese cap. Un grace period de cinco minutos sin cap de salida aún corta cada respuesta que corre más de cinco minutos. Para una parada forzada en un ambiente de test, configura `SGL_FORCE_SHUTDOWN=1`, nunca solo el nombre nuevo. El reintento del gateway se queda fuera: un drain termina la respuesta en el pod que sostiene su cache, y un reintento arranca la respuesta de nuevo desde su primer token en otro pod.

## Desvíos

- "Sube el grace period a cinco minutos." La señal alcanzó al hijo scheduler directamente, así que el drain nunca comenzó. Ningún grace period ayuda a un drain que no arranca, y un grace period más corto que una respuesta en el límite de salida aún corta respuestas.
- "Reintenta los streams rotos en el gateway." Un reintento paga por el prompt y los tokens generados una segunda vez en otro pod. El drain termina la respuesta donde corre.
- "Setea SGLANG_FORCE_SHUTDOWN=1 para una parada rápida en staging." En esta versión el watchdog lee SGL_FORCE_SHUTDOWN, así que el nombre nuevo no hace nada, y una parada forzada se salta el drain, que es el incidente.
- "El scheduler crashed, así que archiva un bug contra el engine." El exit code -15 es una señal, no una falla. El registro indica quién murió primero y quién envió la señal.

## Generaliza

Una parada graceful es un protocolo entre un emisor y un receptor. Sabe qué proceso sostiene el drain, asegúrate de que solo ese proceso reciba la señal, y dimensiona el tiempo que le das desde el trabajo más largo que permites. Luego prueba la parada con una solicitud en flight y lee el exit code, porque una parada que funciona en un servidor idle no prueba nada.

## Enseñado en

El manual de SGLang registra ambas paradas y la trampa del nombre de la variable en [la parte de shutdown de la página de operación](../../../manuals/sglang-101/sections/7-1-operating-sglang.md#apagado-graceful-señala-solo-al-proceso-principal), y [la lección de SRE for AI](../../../phases/17-infrastructure-and-production/23-sre-for-ai/docs/en.md#runbooks-as-code) da la forma del runbook que convierte esta lectura en un chequeo repetible.