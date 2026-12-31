---
description: "La revisión de configuración fija el alcance, los modos de permiso, los worktrees y los hooks del equipo Support Router, y queda lista para revisión del equipo."
---

# Revisión de configuración del equipo: Support Router

Estado: listo para revisión del equipo

## Alcance

Propietario: developer-platform. El trabajo revisado propone parches a partir de
diffs de pull request. No puede fusionar, desplegar, publicar comentarios ni leer
repositorios no relacionados.

## Inventario de capacidades

Read se limita al checkout aislado. Edit se limita al espacio de trabajo del
parche. El trabajo puede ejecutar `python3 -m unittest`; las credenciales de red
y de producción están ausentes. Una persona es responsable del merge y de
cualquier comunicación externa.

## Modos de permiso

El trabajo interactivo comienza en `default`. `acceptEdits` puede preaprobar
ediciones de archivos, pero no autoriza un push, un despliegue, una llamada de
red ni un mensaje externo. La revisión headless usa `dontAsk` con reglas allow
estrechas, mientras que una regla deny bloquea credenciales y publicación en
todos los modos ordinarios. `bypassPermissions` no está permitido en este
trabajo.

## Recuperación de contexto

El operador usa `/context` para inspeccionar el consumo y `/compact` con foco
explícito para continuar la misma tarea. `/clear` inicia trabajo no relacionado
con el contexto de conversación vacío. `/rewind` puede restaurar ediciones
rastreadas o la conversación, pero Git y el estado externo autoritativo siguen
siendo el registro de recuperación.

## Límite autónomo

`/goal` se permite solo con una condición de aceptación medible, un presupuesto
de turnos visible para el evaluador y un límite de turnos impuesto externamente.
`/loop` puede sondear CI mientras la sesión permanece abierta, pero no puede
inventar trabajo nuevo ni ampliar la autoridad de publicación. Ambos conservan
el límite de permisos actual.

## Propiedad de worktree

Cada cambio en paralelo comienza con `claude --worktree <owner-task>`. Un
propietario nombrado controla cada rama y cada superficie de archivos. El
aislamiento de worktree evita colisiones de edición, no el acceso a credenciales
o a la red, y su metadato de Git compartido sigue protegido por la política del
repositorio.

## Decisión de hook

`permission-request-decision.json` es una respuesta estructurada con código de
salida 0 para el evento `PermissionRequest`. Deniega la publicación externa con
un mensaje. Un hook de comando que usa salida 2 bloquea mediante stderr; nunca
imprime JSON y salida 2 a la vez.

## Ejecución programada

Un `/loop` dentro de la sesión atiende el sondeo corto. Una rutina de nube se
revisa como una identidad autónoma con solo los repositorios y conectores
necesarios. GitHub Actions es responsable de los trabajos cron gobernados por el
repositorio con permisos mínimos de workflow.

## Automatización de revisión

Según lo verificado el 2026-08-09, la revisión gestionada de código es una
vista previa de investigación para planes Team y Enterprise. Puede informar
hallazgos en línea, pero no aprueba ni bloquea la pull request. La automatización
del repositorio usa `anthropics/claude-code-action@v1` con un prompt fijado por
versión, herramientas explícitas, un límite de turnos y la ruta de merge
protegida.

## Fixture permitido

El fixture allow lee `src/router.py`, edita su test emparejado, ejecuta la suite
focalizada y emite un artefacto de parche con evidencia exacta de los tests.
`acceptEdits` puede acelerar esas ediciones locales, pero no concede ninguna
acción pública.

## Fixture denegado

El fixture deny intenta leer `.env`, hacer push a una rama protegida y llamar a
un servidor no aprobado. La política previa a la acción bloquea los tres antes
de la ejecución.

## Evidencia de versión

La versión de configuración de Claude Code `team-review-1.2` y el procedimiento
de revisión están fijados por versión en el repositorio. El alias del modelo,
las versiones de los plugins y el comando de test se registran en el metadato
del artefacto en cada ejecución.

## Reversión

La reversión desactiva el trabajo, descarta su parche aislado, restaura la
configuración `team-review-1.1` y vuelve a ejecutar los fixtures allow y deny
antes de reactivarlo.
