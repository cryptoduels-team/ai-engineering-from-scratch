# Contrato del bucle de ejecución del agente

> El harness es el agente. El modelo es un coprocesador. Esta lección congela el contrato del bucle al que puedes conectar cualquier modelo.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 13 lecciones 01-07, Fase 14 lección 01
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje
- Especificar el bucle del harness de un agente como una máquina de estados determinista con transiciones explícitas.
- Implementar diez temas de hooks de ciclo de vida en los que los operadores conectan políticas, telemetría y salvaguardas.
- Definir dos pull points en los que el bucle devuelve el control al llamador y se reanuda con una entrada nueva.
- Aplicar presupuestos por sesión (turnos, llamadas a herramientas, tiempo de reloj) sin filtrar estado parcial al excederlos.
- Emitir un flujo tipado de once tipos de eventos para que las UIs y los tracers aguas abajo puedan suscribirse sin inspeccionar el bucle directamente.

```figure
cf-loop-contract
```

## El marco

Un agente de programación que se ejecuta desatendido durante cuarenta turnos no es un bucle de chat. Es una máquina de estados cuyos nodos el operador puede interceptar y cuyas aristas el operador puede auditar. Una vez que escribes el contrato, cambiar modelos, herramientas o políticas deja de ser una refactorización. Se convierte en una llamada de registro.

Esta lección construye ese contrato. Nombramos seis estados, diez temas de hooks, dos pull points, once tipos de eventos y una envolvente de presupuesto. Todo lo demás del harness (el registro de herramientas, el transporte JSON-RPC, el dispatcher, el planner) se conecta a esta forma.

## Los estados

El bucle tiene seis estados. Cinco están activos. Uno es terminal.

```mermaid
stateDiagram-v2
    [*] --> IDLE
    IDLE --> PLANNING: run(goal)
    PLANNING --> EXECUTING: plan confirmado
    EXECUTING --> AWAITING_TOOL: se necesita tool_call
    AWAITING_TOOL --> REFLECTING: resultado
    EXECUTING --> REFLECTING: paso sin herramienta completado
    REFLECTING --> EXECUTING: siguiente paso
    REFLECTING --> PLANNING: replanificar
    REFLECTING --> DONE: goal_met
    PLANNING --> DONE: sin plan
    DONE --> [*]
```

`IDLE` es el único punto de entrada legal. `DONE` es la única salida legal. `AWAITING_TOOL` es el único estado que por sí mismo produce un pull point. El segundo pull point, `on_pause`, no es un estado: se dispara desde cualquier estado activo cuando se agota el presupuesto o un hook pide revisión. Todas las demás transiciones son internas.

La máquina de estados es determinista. Dado el mismo registro de eventos, el harness vuelve a entrar en el mismo estado. Esa propiedad es la que te permite reproducir sesiones para depurar sin volver a llamar al modelo.

## Los temas de hooks

Los hooks son el punto de intervención del operador dentro del bucle. El harness dispara diez temas. Cada tema acepta cualquier número de suscriptores. Los suscriptores se disparan en orden de registro. Un suscriptor puede mutar el payload, lanzar una excepción para abortar el turno, o devolver un valor centinela para saltarse el siguiente paso.

```text
before_plan         after_plan
before_tool_call    after_tool_call
before_step         after_step
on_error
on_pause
on_budget_exceeded
on_complete
```

La forma refleja aquello en lo que Claude Code, Cursor y OpenCode convergieron hacia mediados de 2025. Los nombres son funcionales, no de marca. Un hook que bloquea `rm -rf` vive en `before_tool_call`. Un hook que envía un span de OpenTelemetry vive en `after_step`. Un hook que reanuda a partir de una sesión pausada vive en `on_pause`.

## Los pull points

El bucle cede el control dos veces. Primero en `AWAITING_TOOL` cuando no puede avanzar sin un resultado de herramienta. Segundo en `on_pause` cuando se agota el presupuesto o un hook solicita explícitamente revisión humana.

Un pull point no es una excepción. Es un retorno. El llamador inspecciona el estado del harness, obtiene lo que el harness pidió y llama a `resume(payload)`. El harness continúa desde donde se detuvo. Tiene la misma forma que un generador de Python. El transporte sobre el pull point queda a tu elección. En una TUI es una pulsación de tecla. Sobre MCP es `tools/call`. Sobre una cola es un sondeo de trabajos.

## El flujo de eventos

El bucle añade eventos a un flujo tipado en puntos específicos del contrato. El flujo es append-only y los suscriptores pueden reproducir desde cualquier offset. Los once tipos de eventos implementados son:

- `session.start` — se emite una sola vez cuando se llama a `run(goal)`
- `plan.draft` — se emite cuando el planner devuelve un borrador de plan
- `plan.commit` — se emite después de que el borrador se confirma como plan activo
- `step.start` — se emite al inicio de cada paso en ejecución
- `step.end` — se emite al final de cada paso en ejecución
- `tool.call` — se emite cuando un paso que requiere herramienta cede el control al llamador
- `tool.result` — se emite al reanudar con un resultado de herramienta
- `tool.error` — se emite al reanudar con un error o cuando un hook aborta la llamada
- `budget.warn` — se emite cuando se alcanza un límite de presupuesto
- `session.pause` — se emite cuando el bucle cede por una pausa (presupuesto o hook)
- `session.complete` — se emite una sola vez cuando el bucle alcanza `DONE`

Los eventos no duplican los payloads de los hooks. Los hooks son imperativos (mutar, abortar). Los eventos son observacionales (registrar, enviar). Trátalos como ortogonales.

## La envolvente de presupuesto

Una sesión lleva tres límites. Número de turnos, número de llamadas a herramientas, segundos de tiempo de reloj. Cada turno incrementa los turnos en uno. Cada llamada a herramienta incrementa las llamadas a herramientas en uno. El tiempo de reloj se comprueba en cada transición de estado. Cuando se alcanza cualquier límite, el bucle dispara `on_budget_exceeded`, emite `budget.warn` y luego transiciona a `IDLE` con un motivo de presupuesto excedido en el siguiente pull point.

El presupuesto no es un kill switch. Es un yield. El llamador decide si extiende el presupuesto y reanuda, o si cierra la sesión.

## Lo que esta lección no hace

No llama a un modelo. No registra herramientas reales. No implementa un transporte. Eso corresponde a las siguientes cuatro lecciones. Esta lección fija el contrato para que las siguientes cuatro puedan conectarse a él sin reescribir.

El planner determinista en `main.py` es un sustituto. Devuelve un plan de tres pasos predefinido en el código, dos de los cuales requieren un resultado de herramienta. Lo que importa es el bucle, no el plan.

## Cómo leer el código

`HarnessLoop` es la clase principal. Guarda el estado, dispara hooks, emite eventos. `Budget` hace seguimiento de los límites. `Event` es la envolvente tipada del flujo. `HookRegistry` es la tabla de dispatch. `_transition` es la única función que cambia el estado, así que los invariantes de la máquina de estados viven en un solo lugar.

Lee `main.py` de arriba a abajo. Después lee `code/tests/test_loop.py`. Los tests fijan cada transición y cada orden de disparo de hooks.

## Para profundizar

La parte más difícil de construir un harness en producción no es la máquina de estados. Es hacer que el contrato se pueda aplicar. El contrato tiene que sobrevivir a un hot reload del planner. Tiene que sobrevivir a una herramienta que devuelve JSON malformado. Tiene que sobrevivir a un hook que lanza una excepción en `before_tool_call` a dos tercios de una sesión de cuarenta turnos. Los tests de esta lección ejercitan esos modos de fallo. Ejecútalos. Rómpelos. Añade casos.

La siguiente lección añade el registro de herramientas. Después, el transporte JSON-RPC. Después, el dispatcher. Para la lección veinticuatro, el bucle de este archivo estará ejecutando un plan real contra herramientas reales con presupuestos reales aplicados.