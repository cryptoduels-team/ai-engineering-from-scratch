---
id: alert-on-the-driver-line
title: An alert on a driver line that paged nine times
card: scenarios
kind: incident
level: 3
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, design-review]
tags: [alerting, kernel-log, unified-memory, health, on-call, sre]
minutes: 25
lessons: [phases/17-infrastructure-and-production/23-sre-for-ai]
manuals: [sglang-101#s-mem-fraction-static-and-startup-sizing, sglang-101#s-ref-incident-index, sglang-101#s-operating-sglang]
practice: []
cheatsheet: [sre-for-ai]
related: [scenarios/health-probes-add-load, scenarios/cold-start-on-gb10]
updated: 2026-11-03
system:
  version: SGLang 0.5.22
  model: Qwen/Qwen3-30B-A3B-Instruct-2507
  hardware: un GB10 con 121.7 GiB de memoria unificada, compartida con otros usuarios
source:
  - manuals/sglang-101/capture/gpu/incidents/gb10-driver-no-memory.txt
  - manuals/sglang-101/capture/gpu/out-gb10/server-default.log
  - manuals/sglang-101/sections/3-2-mem-fraction-static-and-startup-sizing.md
  - manuals/sglang-101/sections/r-3-incident-index.md
  - manuals/sglang-101/sections/7-1-operating-sglang.md
---

## Situación

Un equipo de plataforma ejecuta SGLang en máquinas de escritorio con memoria unificada, que varios equipos comparten. Después de un incidente de memoria en otro lugar, agregan una regla de alerta al log del kernel: pagina al on-call siempre que el driver de GPU registre `NV_ERR_NO_MEMORY`. La primera tarde, la regla pagina nueve veces entre 13:52 y 16:46. Cada pagina es una ráfaga de 3 a 13 líneas idénticas dentro de un minuto, y luego silencio.

El on-call no encuentra ninguna queja de usuario, ninguna petición fallida, y cada servidor saludable. El equipo propone mantener la regla y subir su umbral para que solo una ráfaga larga pagina. Revisas el diseño de la alerta antes de la siguiente semana de on-call, con la tabla de ráfagas, el registro del servidor de un arranque en esa máquina y el manual.

## Evidencia

- [las ráfagas del log del kernel que coincidieron con la regla de alerta, por minuto](evidence/the-alert-feed.txt)
- [un arranque de servidor en la misma máquina: la sonda antes y después de la línea de listo](evidence/a-server-that-became-healthy.txt)
- [los pesos y el pool de un arranque en memoria unificada](evidence/the-startup-memory-moves.txt)
- [lo que dice el manual sobre la línea del driver y lo que no pudo emparejar](evidence/what-the-manual-could-match.txt)
- [la fila del índice de incidentes para esta línea](evidence/the-incident-index-row.txt)

## Preguntas

1. Lee la tabla de ráfagas. ¿Qué patrón muestran los timestamps y los conteos, y qué hace un servidor en esos momentos?
2. El registro del servidor muestra un 503 y luego un 200 en la ruta de health. ¿Qué señal necesitaba el on-call, y la regla la llevaba?
3. El manual no pudo emparejar cada ráfaga con un arranque. ¿Por qué no, y qué dice eso sobre la evidencia que guardas?
4. Diseña la alerta: ¿qué señal pagina a una persona, qué señal es un diagnóstico, y adónde va la línea del driver?
5. ¿Qué runbook convierte esta pagina en un chequeo de cinco minutos en vez de una investigación?

## Recorrido

1. **Lee la forma de las ráfagas.** Nueve minutos llevan líneas, a lo largo de unas tres horas del 2026-10-16, y cada ráfaga cabe dentro de un solo minuto. El manual las fecha: ese era el día de los primeros arranques de test y sweep en esa máquina. Un arranque de servidor en memoria unificada es una ráfaga de asignación. En el listado de arranque los pesos se asientan en 57.75 GB, y tres segundos después el pool toma 10.40 GB para claves y 10.40 GB para valores. La posición del manual es que todo otro programa en la máquina ve esa memoria irse. La línea del driver es algo que la máquina imprime alrededor de un arranque, y la regla paginaba en arranques.
2. **Lee la señal que importa.** En el registro del servidor la primera sonda de health devuelve 503 a las 14:19:12, porque el servidor aún está arrancando. Dos segundos después se imprime la línea de listo, y la sonda de 14:19:15 devuelve 200. Esa transición responde la pregunta del on-call: ¿el servidor subió y sirvió? La línea del driver no responde nada de eso. Dispara en una asignación tanto si el arranque tiene éxito como si falla, así que no lleva información de salud alguna.
3. **Lee lo que no se pudo emparejar.** El manual dice que los registros del servidor de ese día no se guardaron, así que ninguna ráfaga puede emparejarse con un arranque, y que cada servidor en los captures posteriores quedó saludable y terminó sus benchmarks. El índice de incidentes registra el mismo estado y la misma regla: alerta por health, no por esta línea. La lección de evidencia vive dentro de esa frase. Una línea del kernel sin el registro del servidor del mismo minuto es una pista sin sospechoso. Guarda ambos logs, con timestamps, o no podrás decir qué proceso causó qué línea.
4. **Diseña la alerta.** Pagina por un servidor que no llega a su línea de listo dentro de su presupuesto de arranque, y por un servidor que deja de responder su sonda de readiness después de haber estado listo. Pagina por una cola que crece más de lo que los usuarios aceptan. Convierte la línea del driver en un contador en el dashboard, adjunto a una pagina como contexto y nunca una pagina por sí sola. En una máquina compartida de este tipo el manual agrega dos medidas más: ejecuta el servidor en un contenedor con un límite de memoria, y registra la memoria libre de la máquina una vez por segundo durante el arranque, para que la próxima ráfaga venga con el número que la explica.
5. **Escribe el runbook.** La lección de SRE da la forma: síntoma, hipótesis, verificar, actuar. Síntoma: una ráfaga de la línea del driver. Hipótesis: un servidor asignó su pool en ese minuto. Verificar: encuentra un arranque en el registro del servidor dentro del mismo minuto, y lee la transición de health después de su línea de listo. Actuar: nada si el servidor quedó saludable; si un arranque falló, toma el relevo la página de arranque del manual. Con los registros guardados, esto es un chequeo de cinco minutos.

## Resolución

La regla medía asignaciones, no fallos. Paginaba en cada arranque de un servidor saludable, nueve veces en una tarde, y no le daba al on-call nada sobre qué actuar. La regla se retira como paginadora y se queda como contador de diagnóstico. Las paginas que la reemplazan son las transiciones de health: un arranque que no llega a su línea de listo en su presupuesto, y un servidor listo cuya sonda falla. En los días con registros del servidor, cada arranque en esa máquina llegó a su línea de listo, así que la regla de health pagina cero veces donde la regla del driver paginaba en cada arranque.

Con eso vienen dos cambios en la evidencia. El log del kernel y el registro del servidor de cada máquina se guardan juntos, para que una ráfaga futura pueda emparejarse con un proceso. Durante el arranque se registra la memoria libre de la máquina una vez por segundo, lo que pone la asignación que reporta la línea del driver junto al tamaño de pool que imprime el servidor. La propuesta de umbral se descarta, porque un umbral más alto silencia una regla que nunca fue una señal.

## Desvíos

- "Sube el umbral para que solo una ráfaga larga pagina." Las ráfagas eran de 3 a 13 líneas. Un umbral por encima de ellas silencia la regla en un día como este, y en un día peor sigue sin decir nada sobre si un servidor sirve.
- "Baja la fracción de memoria hasta que el driver deje de quejarse." Nadie emparejó una ráfaga con un arranque, así que nadie sabe que un pool más pequeño quita la línea, y un pool más pequeño le cuesta a los usuarios en cada carga. Fija la fracción a propósito para la máquina compartida, por su propia razón.
- "Mantén la pagina, un error del driver siempre es serio." Cada servidor en los captures posteriores quedó saludable. Una pagina sin acción le enseña al on-call a ignorar las paginas.
- "Quita la línea del pipeline de logs." Guárdala como diagnóstico junto a la señal de health. Fecha una asignación, y con los registros del servidor guardados nombra el proceso.

## Generaliza

Alerta por el síntoma que un usuario sentiría, y guarda las líneas del mecanismo como diagnósticos. Una línea que dispara en trabajo normal te pagina en cada éxito. Antes de que una regla pagine a una persona, repléala contra un día bueno conocido, y guarda los registros que te permitan emparejar cada disparo con una causa.

## Enseñado en

El manual de SGLang registra las ráfagas y fija la regla en [la parte de pool compartido de la página de memoria](../../../manuals/sglang-101/sections/3-2-mem-fraction-static-and-startup-sizing.md#un-pool-que-otros-programas-ven), lista el estado en [el índice de incidentes](../../../manuals/sglang-101/sections/r-3-incident-index.md), nombra los endpoints de health en [la página de operación](../../../manuals/sglang-101/sections/7-1-operating-sglang.md), y [la lección de SRE for AI](../../../phases/17-infrastructure-and-production/23-sre-for-ai/docs/en.md#runbooks-as-code) da la forma del runbook.