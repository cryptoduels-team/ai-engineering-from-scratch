---
id: denied-by-policy-or-by-the-user
title: Two refusals, two wordings, one agent file
card: scenarios
kind: incident
level: 2
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, ml-breadth]
tags: [agents, permissions, safety-mode, hooks, tool-calls]
minutes: 20
lessons: []
manuals: [docker-sandboxes-101#s-permissions-safety-and-hooks]
practice: []
cheatsheet: []
related: [scenarios/five-identical-calls]
updated: 2026-11-03
system:
  version: docker-agent v1.149.0 and sbx v0.47.0
  model: ai/qwen3:4b through the local model runner, at temperature 0
  hardware: un Mac, sin GPU
source:
  - manuals/docker-sandboxes-101/capture/fixtures/agents/guarded.yaml
  - manuals/docker-sandboxes-101/capture/fixtures/hooks/log-hook.sh
  - manuals/docker-sandboxes-101/capture/out/20-restricted.txt
  - manuals/docker-sandboxes-101/capture/out/20-strict.txt
  - manuals/docker-sandboxes-101/capture/out/20-hook-stdin.jsonl
  - manuals/docker-sandboxes-101/capture/out/20-debug-tool.txt
  - manuals/docker-sandboxes-101/sections/5-5-permissions-safety-and-hooks.md
---

## Situación

Dos tickets llegan la misma mañana sobre un mismo archivo de agent. El archivo le da al agent un toolset de shell, un patrón `allow` para `echo`, un patrón `deny` para `rm`, y un hook de logging en cada llamada de shell. Ambos engineers enviaron los mismos tres mensajes: ejecuta `echo m101-ok`, ejecuta `pwd`, ejecuta `rm -rf work/m101-nothing`.

El primer engineer ejecuta el agent en un pipeline con `--exec --safety restricted`. El ticket dice que el agent rechaza `rm` con el texto `Tool 'shell' is denied by permissions configuration` y pide que se quite el patrón deny, porque el pipeline necesita un paso de limpieza. El segundo engineer lo ejecuta en una laptop con `--exec --safety strict`. El ticket dice que el agent rechaza `pwd` con el texto `The user rejected the tool call`, que nunca apareció ningún prompt, y que el hook debe estar roto, porque responde allow en cada llamada. Tú tienes ambos tickets y el capture de ambas corridas.

## Evidencia

- [el toolset, el hook y los dos patrones del agent guarded](evidence/the-agent-file.txt)
- [los tres comandos bajo --safety restricted](evidence/the-restricted-run.txt)
- [el segundo y tercer comandos bajo --safety strict](evidence/the-strict-run.txt)
- [los tres records que escribió el hook, uno por llamada](evidence/what-the-hook-received.txt)
- [el script del hook](evidence/what-the-hook-answered.txt)
- [el tool de shell llamado directo, sin modelo en el loop](evidence/the-tool-without-the-model.txt)
- [el orden que el runtime aplica a cada llamada de tool](evidence/the-order-of-decisions.txt)

## Preguntas

1. Los dos rechazos tienen dos redacciones. Antes de abrir el archivo de agent, di qué te dice cada redacción sobre dónde se tomó la decisión.
2. Ningún patrón nombra `pwd`. ¿Por qué corrió en un modo y no en el otro?
3. El hook respondió allow en las tres llamadas. ¿Por qué eso no cambió nada, y qué podría haber cambiado el hook?
4. ¿Qué prueba la ejecución del tool directo, y qué no prueba?
5. ¿Qué ticket reporta un bug, qué reporta el diseño funcionando, y qué cambias para cada uno?

## Recorrido

1. **Lee el archivo de agent.** Un toolset de tipo `shell`. Un hook `pre_tool_use` con `matcher: shell` y `preempt_yolo: true`, que ejecuta un script. Bajo `permissions`, `allow` contiene `shell:cmd=echo*` y `deny` contiene `shell:cmd=rm*`. Nada nombra `pwd`.
2. **Lee la ejecución restricted.** `echo` corrió e imprimió `m101-ok`. `pwd` corrió e imprimió el directorio de trabajo. La llamada `rm` nunca llegó a una herramienta: la respuesta dice que la configuración niega la herramienta. Ese es el patrón `deny`, que coincide `rm*`.
3. **Lee la ejecución strict.** `echo` corrió de nuevo. Para `pwd`, el runtime levantó `tool_call_confirmation` con metadata `blast_radius: safe`, `category: fs-read`, y `safety_label: safe`. Bajo `strict`, cada label pregunta. Con `--exec` no había terminal, así que el ask se volvió un rechazo, y el modelo recibió un mensaje que decía que el usuario rechazó la llamada. La llamada `rm` recibió la misma negación que en el otro modo. Las dos redacciones marcan dos puntos de decisión: una negación nombra la política, y un rechazo nombra a la persona a la que se le preguntó.
4. **Lee los records del hook y el script.** El hook escribió tres records en la ejecución restricted, uno por llamada, incluida la llamada `rm`. Los records llevan `safety_policy: restricted` y el `tool_input` completo. El script añade el record e imprime `permission_decision: allow`. El orden de decisiones pone los hooks preemptivos primero, y de ahí un allow es solo un consejo: un deny o un ask del hook habría terminado la llamada, un allow no la concede. El patrón deny luego bloqueó `rm` en el segundo paso.
5. **Lee la ejecución del tool directo.** `debug tool` llamó a la herramienta de shell del mismo archivo de agent con `echo m101-direct` e imprimió `m101-direct` con exit 0. El tool funciona. Los rechazos son decisiones, no fallos de herramienta. La ejecución directa no dice qué llamaría el modelo, así que solo cierra la pregunta sobre el toolset.
6. **Mapea cada comando al orden.** `echo`: paso tres, un patrón allow. `rm`: paso dos, un patrón deny, en ambos modos. `pwd`: sin patrón, así que paso cinco, el modo de safety sobre el label `safe`: `restricted` permite un label safe, y `strict` pregunta.

## Resolución

El primer ticket describe la política haciendo su trabajo. Un patrón `deny` bloquea la llamada en cada modo, y el orden del manual lo coloca arriba de cada allow, cada ask, y cada modo. Mantén el patrón. Un pipeline que debe borrar archivos lo hace fuera del agent, o con un deny más estrecho que aún excluya `rm -rf`. Quitar la única regla que ningún modo y ningún hook pueden sobreescribir deja a un agent desatendido sin gate.

El segundo ticket reporta un modo que no encaja en una ejecución desatendida. `strict` pregunta en cada llamada sin match, y `--exec` sin terminal convierte cada ask en un rechazo. El fix es `--safety restricted` para la ejecución en la laptop, que deja correr un label `safe` y rechaza `destructive` y `unknown`, o un patrón `allow` para `pwd`. El hook no está roto: un hook preemptivo no concede nada, y su log de tres records muestra que vio cada llamada. La prueba es la ejecución restricted: `pwd` imprimió el directorio de trabajo, `rm` siguió rechazado, y el hook registró los tres.

Una línea del manual corresponde en ambas respuestas de ticket: el client aplica los permisos, estos detienen accidentes, y no son una frontera de seguridad. Para un agent en el que no confías, ejecútalo en un sandbox.

## Desvíos

- "El hook está roto, porque devolvió allow y la llamada aún fue rechazada." Desde un hook preemptivo, un veredicto allow es un consejo. Su deny o ask habría terminado la llamada. Nada está roto.
- "Quita el patrón deny para que el paso de limpieza corra en el pipeline." El deny es la única regla que ningún modo y ningún hook pueden sobreescribir. Un agent desatendido con `rm` permitido no deja gate alguno.
- "Ejecuta con `--yolo` para que nada pregunte." Eso es `autonomous`: cada llamada sin match corre, incluidas `destructive` y `unknown`. El caso `pwd` necesita `restricted` o un patrón allow.
- "El toolset de shell está mal configurado en la laptop." La ejecución directa imprimió `m101-direct` con exit 0 contra el mismo archivo de agent. El tool funciona, y la capa de decisión rechazó.

## Generaliza

Lee primero la redacción de un rechazo. Una negación nombra la política, un rechazo nombra al usuario, y un prompt en una ejecución headless se vuelve un rechazo. Luego mapea cada llamada al orden de decisiones: hooks preemptivos, deny, allow, ask, modo. Elige el modo según quién está mirando la terminal, y recuerda que nada de esto es una frontera de seguridad.

## Enseñado en

[La sección de permisos](../../../manuals/docker-sandboxes-101/sections/5-5-permissions-safety-and-hooks.md#tres-llamadas-en-dos-modos) ejecuta estos tres comandos en ambos modos y da el orden de decisiones.