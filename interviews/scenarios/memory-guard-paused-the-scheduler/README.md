---
id: memory-guard-paused-the-scheduler
title: A memory guard paused the scheduler mid-start
card: scenarios
kind: incident
level: 4
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, design-review]
tags: [unified-memory, gb10, kv-pool, memory-guard, startup, alerting]
minutes: 30
lessons: []
manuals: [sglang-101#s-mem-fraction-static-and-startup-sizing, sglang-101#s-ref-incident-index]
practice: []
cheatsheet: []
related: [scenarios/cold-start-on-gb10, scenarios/ray-oom-unified-memory]
updated: 2026-11-03
system:
  version: SGLang 0.5.22
  model: Qwen/Qwen3-30B-A3B-Instruct-2507
  hardware: un GB10 con memoria unificada, un escritorio que otros usuarios comparten
source:
  - manuals/sglang-101/capture/gpu/incidents/gb10-memory-guard-pauses.txt
  - manuals/sglang-101/capture/gpu/incidents/gb10-driver-no-memory.txt
  - manuals/sglang-101/capture/gpu/out-gb10/server-default.log
  - manuals/sglang-101/sections/3-2-mem-fraction-static-and-startup-sizing.md
  - manuals/sglang-101/sections/r-3-incident-index.md
---

## Situación

Un equipo obtiene tiempo en un desktop GB10 que varias personas comparten, y arranca un servidor SGLang para `Qwen/Qwen3-30B-A3B-Instruct-2507`. Tres arranques en una tarde se detienen después de cargar los pesos. El registro del servidor se para, el proceso del planificador está vivo pero no hace nada por un rato, luego el log continúa como si nada hubiera pasado. Nadie ve un error.

Esa tarde el canal de on-call también recibe pages de una alerta del kernel-log. Nueve ráfagas de una línea del driver de NVIDIA que dice `Out of memory` llegan entre 13:52 y 16:46, hasta 13 líneas en un minuto. El equipo junta las dos cosas: el driver está defectuoso, y el servidor filtra memoria hasta que el driver falla. Piden mover el modelo a una tarjeta más pequeña y dedicada. El dueño del desktop te pide que revises antes de que nadie cambie hardware.

## Evidencia

- [el log del guard alrededor de la primera pausa](evidence/first-pause.txt)
- [dos pausas más en la siguiente hora](evidence/two-more-pauses.txt)
- [los pesos y el pool de un arranque default que se guardó](evidence/the-pool-size.txt)
- [la línea del driver en el kernel log, contada por minuto](evidence/driver-bursts.txt)
- [lo que el manual puede y no puede decir sobre las tres pausas](evidence/what-is-not-proven.txt)
- [las ráfagas del driver y la posición del manual](evidence/alert-on-health.txt)
- [cómo arrancar en una máquina compartida con unified memory](evidence/the-container-rule.txt)

## Preguntas

1. El planificador se paró y luego continuó, y el registro del servidor no muestra error. ¿Qué proceso lo paró, y en qué regla?
2. El guard vio un proceso crecer en decenas de GiB en cinco segundos. ¿Qué asignación es probablemente, y cómo lo chequeas contra un arranque cuyo log se guardó?
3. Las tres pausas reportan crecimientos diferentes. ¿Qué puedes concluir solo del log del guard, y qué no?
4. Nueve ráfagas de la línea del driver cayeron en un día. ¿Qué afirma el manual sobre ellas, y qué haría falta para atar una ráfaga a un arranque?
5. ¿Qué alerta mantienes y cuál remueves, y cuál es el procedimiento de arranque para esta máquina de ahora en adelante?

## Recorrido

1. **Lee primero el log del guard.** El desktop corre un daemon de memory guard para sus otros usuarios. Para el proceso que crece más rápido cuando la memoria libre baja. Su primera entrada lee `Critical: 34.2 GiB left before the freeze zone`, y en el mismo segundo pausó `sglang::schedul` porque creció 36.7 GiB en 5s. Ocho segundos después el guard registró `Back to normal: 28.9 GiB available`. El planificador era el proceso de crecimiento más rápido en la máquina, así que el guard fue correcto por su propia regla. Ese es el stall que vio el equipo, y ningún log del servidor lo registra, porque al servidor no se le dijo nada.
2. **Compara el aumento con un arranque guardado.** El arranque default que el manual guardó muestra lo que el planificador asigna justo después de los pesos: un pool KV que contiene 227,243 tokens, con 10.40 GB para K y 10.40 GB para V, asignados en unos segundos, con 54.84 GB libres antes y 31.22 GB libres después. El manual lee los 36.7 GiB como el tamaño de una asignación de pool KV. También nota un reporte de campo de 25 a 40 GB de asignaciones de vida corta fuera de la fracción, del autotuner y de la captura de graphs, y dice claro que el log del guard no separa el pool de esas. Así que el crecimiento es la asignación de arranque de un servidor en unified memory, y su split exacto no está probado.
3. **Lee las otras dos pausas con el mismo cuidado.** Reportan 9.4 GiB y 28.1 GiB de crecimiento, y cada vez el guard reportó normal en segundos. Los registros del servidor de esos tres arranques no se guardaron, así que nadie puede decir qué asignación atrapó cada pausa. La tabla del manual de seis arranques guardados muestra por qué un número solo induciría a error de todos modos: los mismos pesos medidos entre 54.78 y 57.92 GB, y los pools fueron de 216,775 a 258,017 tokens, porque la file cache del kernel cambió durante cada carga. Lo que el log del guard sí prueba es un proceso que crece en decenas de GiB en segundos y luego deja de crecer. Un leak mantendría al guard ocupado después de la línea del pool, y ninguna entrada muestra eso.
4. **Lee las ráfagas del driver como un conteo, no como un veredicto.** La línea del kernel es `NV_ERR_NO_MEMORY` desde el allocator del driver. Las ráfagas están fechadas 2026-10-16, el día de los primeros arranques de test y sweep, con 3 a 13 líneas por minuto. El manual no guardó logs del servidor de ese día, así que no puede asociar una ráfaga con un arranque y se niega a hacerlo. Lo que sí puede decir es que cada servidor en sus captures posteriores se puso saludable y terminó sus benchmarks. Para atar una ráfaga a un arranque necesitarías el registro del servidor con timestamps y el log de memoria libre de la máquina para el mismo minuto.
5. **Convierte la lectura en un procedimiento.** La posición del manual para una GB10 compartida tiene cuatro pasos: arranca SGLang en un container con un límite de memoria, arranca debajo de la fracción de 0.7 que usó su kit, registra la memoria libre de la máquina una vez por segundo durante el arranque, y sube la fracción solo después de haber visto el pico. Añade dos más desde la misma página: pasa `--mem-fraction-static` a propósito, y avisa a los otros usuarios de la máquina antes de arrancar. Para el guard, el manual acordó con el dueño pararlo durante el tiempo de sus corridas. Sobre la alerta, la posición es una sentencia: no alertes por la línea del driver sola, alerta cuando un servidor no se pone saludable.

## Resolución

En la medida en que muestra la evidencia, el servidor no filtraba memoria y el driver no estaba defectuoso. Un guard que vigila toda la máquina pausó al scheduler mientras asignaba su pool, tres veces, y lo reanudó cada vez en segundos. Las ráfagas del driver cayeron en el mismo día, y los captures no guardan ningún enlace desde ninguna ráfaga a un arranque fallido o a un usuario que vio un error.

El equipo mantuvo el modelo en la GB10 y cambió cómo arranca: una fracción explícita, un container con un límite de memoria, un registro de memoria libre durante el arranque, y un acuerdo con el dueño sobre el guard mientras el servidor corre. La página del kernel-line fue reemplazada con una alerta de health sobre la línea de ready del servidor y su endpoint de health, que en el arranque guardado devolvió 503 antes de la línea de ready y 200 después de ella. La medición que apoya el cambio es el set de arranques posteriores, que llegaron a sus líneas de pool y corrieron sus benchmarks sin ninguna pausa y sin ningún page.

Dos cosas quedan abiertas, y el write-up lo dice. Ningún capture ata una ráfaga del driver a un arranque, y el reporte de campo de asignaciones fuera de la fracción es de antes de esta versión y no se midió aquí.

## Desvíos

- "El servidor filtra memoria hasta que el driver falla." El guard registró normal en segundos de cada pausa, y ninguna entrada muestra crecimiento después de que el pool estuvo en su lugar. Un pool de decenas de GB asignado en segundos es el diseño, no un leak.
- "Reemplaza el driver." Las ráfagas no llevan ningún fallo visible al usuario en los captures, y cada servidor posterior se puso saludable. Una línea en el kernel log no es un incidente hasta que un usuario o una sonda ve uno.
- "Sube la fracción, para que el pool se asigne una vez y el guard deje de quejarse." La fracción fija el tamaño del pool. Un pool más grande crece más rápido y deja menos para los otros usuarios. Bájala, capa el container, y mira el pico.
- "Matchea cada ráfaga a un arranque desde los timestamps." Sin los registros del servidor de ese día el match es una suposición, y el manual se negó a hacerla. Guarda los registros que te permiten correlacionar antes de correlacionar.
- "Muévete a una tarjeta dedicada más pequeña." Eso cambia una máquina compartida por un pool más pequeño y renuncia al resultado que la GB10 sirvió en cada ejecución posterior. Arregla primero el procedimiento de arranque, luego decide.

## Generaliza

En unified memory, un pool KV es memoria que toda la máquina cede en unos segundos, y cada guard, daemon y usuario en esa máquina lo ve irse. Trata el arranque de un servidor como un evento que anuncias, capas y loggeas, no como algo que pasa dentro de un proceso. Cuando una alerta dispara, pregunta qué midió y a quién dañó. Guarda los registros que te permiten conectar un evento con una causa, y cuando falten, escribe que la conexión no está probada en vez de afirmarla.

## Enseñado en

La página de memoria de SGLang 101 registra las pausas y las ráfagas del driver en [un pool que otros programas ven](../../../manuals/sglang-101/sections/3-2-mem-fraction-static-and-startup-sizing.md#un-pool-que-otros-programas-ven) y da el procedimiento de arranque en [memoria fuera de la fracción](../../../manuals/sglang-101/sections/3-2-mem-fraction-static-and-startup-sizing.md#memoria-fuera-de-la-fracción), y [el índice de incidentes](../../../manuals/sglang-101/sections/r-3-incident-index.md#nuestra-captura) lista ambos con su status.