---
id: first-divergence-at-turn-zero
title: A flaky agent check that compared the wrong sessions
card: scenarios
kind: incident
level: 3
roles: [ai-evaluation-reliability-engineer, agentic-ai-engineer]
rounds: [debugging, design-review]
tags: [agents, regression-test, sessions, cassettes, determinism]
minutes: 25
lessons: []
manuals: [docker-sandboxes-101#s-session-db-sessions-diff-and-eval]
practice: []
cheatsheet: []
related: [scenarios/eval-failed-with-zero-cost]
updated: 2026-11-03
system:
  version: docker-agent v1.149.0 and sbx v0.47.0
  model: a recorded cassette of ai/qwen3:4b, replayed with no model
  hardware: un Mac, sin GPU
source:
  - manuals/docker-sandboxes-101/capture/out/21-two-runs.txt
  - manuals/docker-sandboxes-101/capture/out/18-transcript.txt
  - manuals/docker-sandboxes-101/capture/out/21-sessions-diff.txt
  - manuals/docker-sandboxes-101/capture/out/21-sessions-diff.json
  - manuals/docker-sandboxes-101/capture/out/20-restricted.txt
  - manuals/docker-sandboxes-101/capture/out/21-session-db.txt
  - manuals/docker-sandboxes-101/sections/5-6-session-db-sessions-diff-and-eval.md
---

## Situación

Un equipo mantiene un agent pequeño que lista los archivos de un repositorio y cuenta líneas. Cada cambio a su archivo de agent pasa por un check: corre el agent, luego compara la sesión más nueva con la anterior con `sessions diff`, y falla el job cuando las dos difieren. En una semana el check dio tres resultados diferentes. Una vez imprimió `Error: unknown shorthand flag: '1' in -1`. Una vez pasó. Una vez falló con `sessions diverged` y una primera divergencia en el turno 0, donde un lado llamó `list_directory` y el otro lado llamó `shell`.

El equipo lee los tres resultados como prueba de que el agent es nondeterministic, y un pull request propone borrar el check. Tienes las líneas de comando, las salidas de las tres comparaciones, y el session store de la máquina que los corrió.

## Evidencia

- [dos corridas del files agent desde la misma cassette](evidence/two-replays-of-one-cassette.txt)
- [el transcript que replaya la cassette](evidence/the-five-turns.txt)
- [el primer intento, en la forma que da el texto de ayuda](evidence/the-help-form.txt)
- [los dos replays comparados](evidence/identical-over-five-turns.txt)
- [la sesión más nueva contra la tercera más nueva, con la flag de CI](evidence/the-divergence.txt)
- [el primer turno de la corrida restricted del agent guarded](evidence/the-third-newest-session.txt)
- [la tabla de sesiones y los cinco títulos más nuevos](evidence/the-sessions-table.txt)

## Preguntas

1. ¿Cuál de los tres resultados dice algo sobre el agent, y cuáles dicen algo sobre el comando?
2. Dos ejecuciones desde la misma grabación acordaron entre sí. ¿Qué fija una cassette, y qué deja libre?
3. La divergencia nombra `list_directory` contra `shell` en el turno 0. ¿Cuáles son las dos sesiones, y cómo lo sabes?
4. ¿Qué compara la comparación, y por qué se detiene en la primera diferencia?
5. Reescribe el check para que una divergencia solo pueda venir de un cambio al agent.

## Recorrido

1. **Lee las dos ejecuciones.** Mismas flags, mismo directorio de trabajo, misma cassette, los mismos dos mensajes, y la misma respuesta final ambas veces. Una cassette sostiene las respuestas de modelo grabadas, y `--fake` las replaya sin modelo. El modelo está fuera del bucle, así que las únicas partes libres son los operands y la medida.
2. **Cuenta los turnos.** El transcript que replaya la cassette tiene cinco respuestas de modelo: una llamada `list_directory`, una respuesta, una llamada `shell` que el usuario rechazó, una llamada `read_file`, y una respuesta. Esas cinco respuestas son los cinco turnos que reporta la comparación.
3. **Lee el comando fallido.** El texto de ayuda da la forma con referencias negativas desnudas, y el analizador lee la primera como una opción. El error nombra al parser de flags y nada más. Pon `--` antes de las referencias, como hace el segundo comando. Este resultado no dice nada sobre el agent.
4. **Lee el pass.** Los dos replays comparados fueron idénticos sobre los cinco turnos, y la forma JSON cuenta `turns_a` 5, `turns_b` 5, `turns_matched` 5. Este es el resultado para el que existe el check.
5. **Lee el fallo.** La comparación es entre la sesión más nueva, con 5 turnos, y la tercera más nueva, con 6 turnos. La más nueva llamó `list_directory` primero. La tercera más nueva llamó `shell` con `echo m101-ok` primero. Esa primera llamada coincide con la ejecución en modo restringido de un archivo de agent diferente, el agent guarded, que responde un mensaje de usuario diferente. La referencia `-3` no apuntaba a una ejecución del files agent en absoluto.
6. **Lee el session store.** Las referencias relativas cuentan cada sesión en un `session.db` por tiempo de creación, y la tabla contiene corridas de cada archivo de agent más las sub-sesiones de las ejecuciones del equipo. Las cinco filas más nuevas se titulan todas `Running agent`, así que un título no puede distinguir corridas. Lo que sea que corrió última en esta máquina es `-1`.
7. **Lee lo que mide la comparación.** Compara la secuencia de tool calls e ignora la prosa del assistant. Después de la primera diferencia cada turno posterior es downstream, así que reporta una divergencia y se detiene.

## Resolución

El agent no cambió. El resultado flaky vino de los operands: una referencia relativa a un session store compartido que contenía corridas de otros agents, y una forma de comando del texto de ayuda que el analizador rechaza. La comparación honesta única, dos replays de una cassette, coincidió en los cinco turnos.

El check reparado arregla tres cosas. Fija el modelo, grabando una cassette con `--record=PATH` y `--models-gateway` y replayando ambos lados con `--fake`, una llamada a herramienta por mensaje, porque un turno con dos llamadas paralelas responde 500 en el replay. Fija los operands, dándole al check su propio directorio de datos con `--data-dir`, para que su `session.db` contenga solo sus propias corridas, y escribiendo `--` antes de las referencias. Fija la medida, corriendo `sessions diff --fail-on-divergence` y leyendo solo la primera divergencia. La prueba es el pass que ya existe: con una cassette en ambos lados, el reporte contó 5 turnos matched de 5, y el exit code fue 0.

## Desvíos

- "El agent es nondeterministic, así que borra el check." Dos replays desde una cassette coincidieron en los cinco turnos. La comparación que falló comparó dos agents diferentes.
- "Cita la referencia como `'-1'` para arreglar el error de flag." El analizador aún ve un guión inicial. `--` termina el parsing de flags.
- "Compara el texto del assistant en vez de las tool calls." La prosa varía entre corridas live, y la comparación la ignora a propósito. Las llamadas a herramientas son el comportamiento.
- "Lee los turnos después del turno 0 para encontrar más bugs." Todo después de la primera divergencia es downstream de ella y no se compara.

## Generaliza

Un check de regresión sobre un agent necesita tres cosas fijas: las respuestas del modelo, los operands, y la medida. Una cassette fija la primera. Un session store privado y referencias explícitas fijan la segunda. Una comparación de llamadas a herramientas que se detiene en la primera diferencia fija la tercera. Cuando un check alterna entre pass y fail, averigua qué comparó antes de culpar a lo que midió.

## Enseñado en

[La sección de sessions](../../../manuals/docker-sandboxes-101/sections/5-6-session-db-sessions-diff-and-eval.md#sessions-diff) muestra la forma de ayuda, la forma funcional y esta divergencia.