---
id: the-sandbox-stopped-itself
title: The sandbox stopped itself
card: scenarios
kind: incident
level: 1
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [screen, debugging]
tags: [sandbox, lifecycle, auto-stop, daemon-log]
minutes: 15
lessons: []
manuals: [docker-sandboxes-101#s-sbx-run-create-stop-and-rm, docker-sandboxes-101#s-kit-tck-diagnose-and-the-claims-this-manual-checked]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
system:
  version: sbx v0.47.0
  model: none; shell commands inside the sandbox
  hardware: un Mac con el runtime de microVM
source:
  - manuals/docker-sandboxes-101/capture/out/04-auto-stop.txt
  - manuals/docker-sandboxes-101/capture/out/04-prune.txt
  - manuals/docker-sandboxes-101/sections/2-1-sbx-run-create-stop-and-rm.md
  - manuals/docker-sandboxes-101/sections/7-4-kit-tck-diagnose-and-the-claims-this-manual-checked.md
---

## Situación

Un developer abre un shell sandbox en un repositorio, arranca una instalación larga de dependencias, y cierra el terminal para ir a una reunión. Una hora después `sbx ls` muestra el sandbox con el status `stopped`. La instalación no terminó, y no se imprimió ningún error en ningún lado donde el developer miró. Concluyen que el daemon crashed o que alguien removió el sandbox, y quieren recrearlo desde cero.

Tienes los dos listados, las líneas del registro del daemon para ese sandbox, y la salida de un stop explícito y un prune de otro día.

## Evidencia

- [sbx ls antes y después de que se cerró la última sesión](evidence/running-then-stopped.txt)
- [las dos líneas de auto-stop del log del daemon para m101-demo](evidence/the-daemon-log.txt)
- [un stop explícito, un prune, y la lista después de él](evidence/stop-prune-and-the-empty-list.txt)

## Preguntas

1. ¿El sandbox crashed, fue removido, o se paró? ¿Qué listado lo zanja?
2. ¿Qué dicen las dos líneas del registro del daemon, y en qué nivel?
3. ¿Qué sobrevive a un stop, y qué no?
4. ¿Cómo vuelves a entrar a este sandbox, y qué habría hecho prune?
5. ¿Cómo mantienes un job corriendo después de que te desconectas?

## Recorrido

1. **Lee el status.** El primer listado muestra `running` y el segundo `stopped`. Un sandbox removido no está listado. Un daemon crashed no podría responder `sbx ls`. El sandbox se paró.
2. **Lee el registro del daemon.** Ambas líneas son `INFO`, no errores. La primera dice que el grace period de auto-stop expiró y el runtime se está parando. La segunda dice que el runtime fue auto-stopped después de que la última sesión se desconectó. El trigger fue el terminal cerrado: era la última sesión. Cada línea lleva la versión del daemon, así que sabes qué release lo hizo.
3. **Sabe lo que un stop mantiene.** El stop explícito imprime `state preserved` y el comando de restart. El manual lista lo que persiste a través de un stop y un restart: paquetes instalados, imágenes Docker, cambios de configuración, historial de comandos, y archivos del workspace no en un mount. Un proceso en corrida no está en esa lista, así que la instalación murió con el microVM.
4. **Vuelve del modo correcto.** `sbx run --name m101-demo` readjunta y arranca el sandbox parado. `sbx prune` lo habría borrado: en el capture removió ambos sandboxes parados y dejó una lista vacía, y `rm` y `prune` también borran los secrets scoped al sandbox.
5. **Mantenlo corriendo a propósito.** `sbx run -d` contra un sandbox existente lo mantiene corriendo después de que las sesiones se desconectan, hasta que lo pares o remuevas. Un kit puede declarar la capability `long-running@1` para el mismo efecto. El ledger del manual marca el auto-stop como observado y no documentado, así que espera que ninguna página te avise.

## Resolución

El daemon paró el sandbox a propósito después de que se cerró la última sesión y pasó un grace period, y su log lo dice a nivel INFO. Nada crashed y nada fue removido. El developer se readjunta con `sbx run --name`, encuentra los paquetes que habían terminado de instalarse aún ahí, y arranca la instalación de nuevo. Para el próximo job largo arranca el sandbox detached, para que ninguna sesión sea la última. Prune se queda fuera del runbook hasta que un sandbox se quiera gone.

## Desvíos

- "Corre sbx prune para limpiar, luego crea el sandbox de nuevo." Prune remueve cada sandbox parado, con su estado y sus secrets. El sandbox que quieres de vuelta es exactamente uno parado.
- "El daemon crashed." Escribió dos líneas INFO y respondió el listado. Un crash habría dejado sin segundo listado.
- "Crea un sandbox nuevo con el mismo nombre." El nombre pertenece al parado, y un sandbox nuevo perdería el estado instalado. Readjunta en vez de eso.

## Generaliza

Cuando algo que arrancaste se fue, pregunta si se paró, falló, o fue borrado, y lee el registro del componente que es dueño de su lifecycle antes de reconstruir nada. Una plataforma que para trabajo idle por su propia cuenta lo hará de nuevo. Encuentra la opción o la capability que marca trabajo como long-running y úsala a propósito.

## Enseñado en

[La página de lifecycle](../../../manuals/docker-sandboxes-101/sections/2-1-sbx-run-create-stop-and-rm.md) registra el auto-stop y lo que un stop mantiene, y [el ledger de claims](../../../manuals/docker-sandboxes-101/sections/7-4-kit-tck-diagnose-and-the-claims-this-manual-checked.md) da el comportamiento con veredicto observed, sin ninguna página de vendor detrás.