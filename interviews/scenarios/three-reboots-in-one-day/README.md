---
id: three-reboots-in-one-day
title: Three reboots in one day under RL load
card: scenarios
kind: incident
level: 4
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, design-review, system-design]
tags: [reboot, thermal, heat-guard, unified-memory, rl, guardrails]
minutes: 30
lessons: [phases/17-infrastructure-and-production/24-chaos-engineering-llm, phases/17-infrastructure-and-production/23-sre-for-ai]
manuals: [miles-101#s-ref-lab-notes, sglang-101#s-sglang-as-an-rl-rollout-engine]
practice: []
cheatsheet: [sre-for-ai]
related: [scenarios/rl-experiment-hygiene, scenarios/thermal-throttle-voided-ab-test]
updated: 2026-11-03
system:
  version: Miles main 08752a12 with its own SGLang 0.5.22 build
  model: Qwen/Qwen3-0.6B
  hardware: un GB10 con 128 GB de memoria unificada, una máquina de escritorio con una corrida RL de 48 pasos
source:
  - manuals/sglang-101/capture/gpu/incidents/gb10-boot-list.txt
  - manuals/sglang-101/sections/7-2-sglang-as-an-rl-rollout-engine.md
  - manuals/miles-101/capture/gpu/heat-guard.sh
  - manuals/miles-101/capture/gpu/out-gb10/thermostat.log
  - manuals/miles-101/sections/r-3-lab-notes.md
---

## Situación

Un equipo de investigación corre una ejecución GRPO de 48 pasos de `Qwen/Qwen3-0.6B` en una máquina de escritorio con una GB10. El 2026-10-18 la máquina se reinició tres veces. La ejecución muere con ella cada vez, y lo mismo todo otro job en la máquina. La lista de boots muestra que los tres boots duraron 13, 26 y 74 minutos. El journal no tiene panic, ni kill de out-of-memory, ni línea de error antes de ninguno de los tres finales. El equipo quiere una causa y un fix antes de arrancar los próximos dos seeds.

Dos propuestas están en la mesa. Una dice que el engine se quedó sin memoria y pide una fracción de memoria de engine más baja. La otra dice que la máquina no es apta para RL y pide una GPU en la nube. Tienes la lista de boots, un script de guard que alguien escribió esa mañana, su log, y las lab notes del manual.

## Evidencia

- [la lista de boots de la máquina, leída cuatro días después](evidence/the-boot-list.txt)
- [lo que el manual registra sobre la carga de ese día y el guard](evidence/what-ran-that-day.txt)
- [el loop del heat guard](evidence/the-guard-loop.txt)
- [las primeras pausas y el cambio de regla](evidence/the-first-hour-of-the-guard.txt)
- [el guard cuatro días después](evidence/a-later-afternoon.txt)
- [el heat guard y el conteo de pausas en las lab notes](evidence/the-pause-count.txt)

## Preguntas

1. Lee la lista de boots. ¿Qué tienen en común los tres boots cortos, y qué muestra el último boot de ese día?
2. El journal no da causa. Nombra las causas candidatas para una máquina que se para sin una línea de log, y di cuáles descarta la evidencia.
3. Lee el bucle del guard. ¿Qué vigila, qué hace, y para qué son sus dos timers?
4. El guard pausó el container 1,005 veces. ¿Qué le hace eso a cada medición desde esas corridas, y qué números sobreviven?
5. La lección de chaos pide un safety plane con kill switch y límites de blast-radius. ¿Dónde se sienta este guard en ese diseño, y qué le falta?
6. Debes declarar la causa en el postmortem. ¿Qué puedes escribir, y qué no debes escribir?

## Recorrido

1. **Lee los boots.** Los boots de los dos días antes corrieron a través de todo el día de trabajo. El día del incidente la máquina se levantó a las 04:22 y se fue dentro de un cuarto de hora, se levantó a las 04:44 y duró media hora, se levantó a las 07:52 y duró un poquito más de una hora. El boot que empezó a las 10:44 corrió hasta las 03:00 de la mañana siguiente, y el boot de 2026-10-21 entró al día siguiente. Cada boot corto terminó sin registro de shutdown. El log del guard empieza a las 10:57 de esa misma mañana, dentro del primer boot que duró.
2. **Descarta lo que puedas.** Cuatro causas paran una máquina entera y pueden dejar el journal en silencio: un kernel panic, un memory kill, un evento de power y un thermal shutdown. Un panic deja una traza en el journal, y no hay ninguna. Un memory kill en esta máquina es un evento loggeado que para un proceso: Ray escribe la línea de memoria del nodo y mata un worker, y la máquina se queda arriba, como muestra el escenario de Ray out-of-memory. Eso descarta la propuesta de bajar la fracción de memoria del engine, porque el síntoma no coincide. Power y calor remain, y la evidencia no puede separarlos directamente, porque nadie registró la temperatura de la GPU en el momento de ningún stop. Lo que la evidencia sí puede mostrar es qué pasó una vez que el calor se mantuvo abajo.
3. **Lee el guard.** Cada 5 s el script lee la temperatura de la GPU. Cuando un container de Miles está corriendo y la temperatura está en 84 o arriba, pausa el container y anota el tiempo. Mientras está pausado, resume cuando la temperatura está en 74 o abajo y al menos 45 s han pasado, o después de 120 s sin importar nada. Si el container se fue, lo olvida, y en exit resume cualquier cosa que haya pausado, para que ninguna corrida se quede congelada. Los dos timers son un piso y un techo: el piso le da tiempo a la GPU para enfriarse, y el techo acota el costo de cualquier pausa individual.
4. **Lee la primera hora.** La primera regla fue 80 y 68. El registro muestra una pausa a 80 C y un resume a 68 C quince segundos después, luego pausa tras pausa dentro de un minuto. El equipo cambió la regla a mano dos veces esa mañana, y desde las 11:27 corrió a 84 y 74. Cuatro días después el patrón es estable: pausa a 84 o 85 C, resume a 72 o 73 C después de 45 s, como una vez por minuto bajo carga. Las lab notes cuentan 1,005 pausas hasta 2026-10-22.
5. **Lee lo que costaron las pausas.** Sobre las 9.3 horas de los seeds 2 y 3, el container estuvo pausado por unos 58 percent del tiempo. Una pausa para el proceso y no cambia su aritmética, así que el manual lee el reward, las longitudes de respuesta, la porción de respuestas cortadas y el gap de log-probabilidad como válidos, y dice que no probó esto con una ejecución pausada y una no pausada del mismo seed. Los tiempos de rollout no son válidos, y el manual no los reporta para esos seeds. Cada número de wall-clock desde una ejecución con guard necesita la regla de paso limpio de las lab notes: timer solo pasos que no overlapen ninguna pausa, y compara números de paso.
6. **Coloca el guard en el safety plane.** La lección de chaos nombra un safety plane de kill switch, ventanas de supresión, límites de blast-radius y gates de error-budget. El guard es un límite de blast-radius en un container, con un resume-on-exit que actúa como kill switch para el guard mismo. Le falta un alert, un registro de temperatura propio más allá de las líneas de pausa y resume, un bound sobre la porción total pausada de una ejecución, y un test de que la pausa deja los resultados sin cambios. Es una mitigación, no un diagnóstico.
7. **Escribe el postmortem.** La sentencia honesta es que la máquina se paró tres veces bajo carga RL sostenida sin causa en el journal, que un guard que mantiene la GPU en 84 C o abajo estuvo corriendo durante cada boot posterior, y que ningún stop recurrió bajo él. Eso es una correlación con un mecanismo plausible. La sentencia "thermal shutdown confirmed" necesita una lectura de temperatura a través de un stop o un registro de evento de hardware, y ninguno existe.

## Resolución

La causa no está registrada, y el postmortem lo dice. La mitigación es un guard que trata el calor de la máquina como un presupuesto: pausa el container a 84 C, resume a 74 C después de al menos 45 s, y nunca sostiene una pausa más larga que 120 s. Con el guard encendido, el boot que empezó a las 10:44 el 2026-10-18 corrió hasta las 03:00 del día siguiente, el boot de 2026-10-21 entró al 2026-10-22 mientras el guard loggeaba pausas a través de la tarde, y la máquina no se paró de nuevo a través de 1,005 pausas. El costo también está medido: 58 percent del tiempo wall-clock de los seeds 2 y 3 se pasó pausado, así que sus tiempos de rollout no se reportan, y cada timing posterior sigue la regla de paso limpio.

La propuesta de memoria se declina, porque un memory kill es un evento loggeado que para un proceso y deja la máquina arriba. La propuesta de cloud se difiere, porque la máquina sostuvo cuatro días bajo el guard. Los próximos pasos son los que convertirían la correlación en una causa: registra la temperatura de la GPU una vez por segundo a un archivo que sobreviva a un reboot, lee el registro de evento de hardware después de cualquier stop, y corre la misma carga una vez sin el guard un día cuando un stop no cueste nada.

## Desvíos

- "Baja la fracción de memoria del engine, debe ser out of memory." Un memory kill escribe una línea y para un proceso, y el journal no tiene ninguna mientras la máquina entera se paró. Una fracción más baja también encoge el pool para cada rollout.
- "El journal está vacío, así que fue power, llama a facilities." No excluido, y vale un chequeo. Pero los stops vinieron bajo carga sostenida en un día y no recurrieron una vez que la GPU se mantuvo en 84 C o abajo. Registra la correlación y mantén ambos candidatos abiertos.
- "Setea el guard a 80 C para estar seguro." La primera regla corrió a 80 y 68, y el registro muestra una pausa cada minuto. El equipo la subió a 84 y 74 esa mañana. Un límite más apretado compra más pausas, y cada pausa entra en un tiempo de paso.
- "Mantén el guard y confía en los tiempos de paso." Los seeds 2 y 3 pasaron 58 percent de su tiempo pausados. Timer solo pasos que no overlapen ninguna pausa, y compara números de paso, como hacen las lab notes.
- "Llámalo thermal shutdown en el postmortem." Ninguna temperatura fue registrada en el momento de ningún stop. Escribe lo que se vio: tres stops sin una causa, y ningún stop desde el guard.

## Generaliza

Cuando una máquina se para sin una línea de log, el postmortem honesto nombra los candidatos, la evidencia que descarta cada uno, y la mitigación que aplicaste con su costo. Un guard que mantiene un recurso bajo un límite es un safety plane para un container: compra uptime con tiempo wall-clock, así que las reglas de medición cambian el día que lo enciendes, y el postmortem dice "no recurrió bajo el guard", nunca "causa encontrada".

## Enseñado en

Las lab notes de Miles dan el guard y la regla de paso limpio en [la sección del heat guard](../../../manuals/miles-101/sections/r-3-lab-notes.md#el-guard-de-calor), el manual de SGLang registra los tres shutdowns y la porción pausada en [la parte de dos seeds más de la página del rollout engine](../../../manuals/sglang-101/sections/7-2-sglang-as-an-rl-rollout-engine.md#dos-seeds-más), y [la lección de chaos engineering](../../../phases/17-infrastructure-and-production/24-chaos-engineering-llm/docs/en.md#guardrails-are-mandatory) y [la lección de SRE for AI](../../../phases/17-infrastructure-and-production/23-sre-for-ai/docs/en.md#runbooks-as-code) dan el safety plane y la forma del runbook.