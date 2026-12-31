# Agentes en segundo plano de larga duración: ejecución durable

> Los agentes de largo horizonte en producción no se ejecutan en `while True`. Cada llamada al LLM se convierte en una actividad con checkpoint, reintento y replay. La integración de OpenAI Agents SDK con Temporal alcanzó disponibilidad general (GA) en marzo de 2026. Claude Code Routines (Anthropic) ejecuta invocaciones programadas de Claude Code sin un proceso local persistente. Las sesiones se pausan ante entrada humana, sobreviven a los despliegues y se reanudan desde el último checkpoint indexado por `thread_id`. Detrás de la nueva ergonomía subyace un patrón antiguo — la orquestación de workflows — con una entrada nueva: las llamadas al LLM como actividades no deterministas que deben reproducirse de forma determinista tras una recuperación.

**Tipo:** Aprender
**Lenguajes:** Python (stdlib, máquina de estados de ejecución durable mínima), TypeScript
**Prerrequisitos:** Fase 15 · 10 (Modos de permisos), Fase 15 · 01 (Agentes de largo horizonte)
**Tiempo:** ~60 minutos

## El problema

Consideremos un agente que se ejecuta durante cuatro horas. Llama a tres herramientas, consulta al usuario dos veces y realiza cuarenta llamadas al LLM. A mitad de camino, el host donde corre se reinicia. ¿Qué ocurre?

- En un bucle `while True` ingenuo: todo se pierde. La ejecución se reinicia desde cero. Las tres llamadas a herramientas (con efectos secundarios reales) se vuelven a ejecutar. Se vuelve a pedir al usuario cosas que ya aprobó. Se facturan de nuevo cuarenta llamadas al LLM.
- Con ejecución durable: la ejecución se reanuda desde el checkpoint más reciente. Las actividades ya completadas no se vuelven a ejecutar; sus resultados se reproducen desde el registro durable. El usuario no vuelve a aprobar lo que ya aprobó. Las llamadas al LLM ya realizadas no se facturan de nuevo.

Es el mismo patrón que los motores de workflows llevan una década implementando (Temporal, Cadence, Cherami de Uber). Lo nuevo es que las llamadas al LLM son ahora un tipo de actividad — no determinista, cara, con efectos secundarios — y encajan de forma limpia en este patrón.

El tema recurrente de la lección: la fiabilidad de largo horizonte decae (METR observa una «degradación de 35 minutos» — la tasa de éxito cae de forma aproximadamente cuadrática con el horizonte). La ejecución durable permite ejecuciones más largas de lo que el perfil de fiabilidad soporta, lo cual es una forma nueva de fallar de manera segura si el diseño es correcto y de manera insegura si es incorrecto.

## El concepto

### Actividades, workflows y replay

- **Workflow**: código de orquestación determinista. Define la secuencia de actividades, las ramificaciones, las esperas. Debe ser determinista para que pueda reproducirse desde el registro de eventos sin divergencias sorpresivas.
- **Actividad**: una unidad de trabajo no determinista y propensa a fallar. Llamada al LLM, llamada a una herramienta, escritura de archivo, petición HTTP. Cada actividad se registra con sus entradas y (una vez completada) sus salidas.
- **Registro de eventos**: el almacén de respaldo durable. Cada inicio, finalización, fallo y reintento de una actividad, y cada decisión del workflow, queda registrado.
- **Replay**: tras una recuperación, el código del workflow se vuelve a ejecutar desde el principio; toda actividad ya completada devuelve su resultado registrado sin volver a ejecutarse. Solo las actividades que no habían terminado se ejecutan realmente.

Tiene la misma forma que React re-renderizando contra un DOM virtual, o Git reconstruyendo un árbol de trabajo a partir de commits. El determinismo en el orquestador es lo que abarata la durabilidad.

### Por qué las llamadas al LLM encajan en el patrón

Las llamadas al LLM son:
- No deterministas (temperatura > 0; incluso con temperatura 0 hay deriva entre versiones del modelo).
- Caras (dinero y latencia).
- Propensas a fallar (límites de tasa, timeouts).
- Con efectos secundarios (si invocan herramientas).

Este es exactamente el perfil de una actividad. Envolver cada llamada al LLM como actividad te da reintentos con backoff exponencial, checkpointing entre reinicios y una traza reproducible para depuración.

### Checkpoints indexados por `thread_id`

LangGraph, Microsoft Agent Framework, Cloudflare Durable Objects y Claude Code Routines convergieron en la misma forma de API: un `thread_id` (o equivalente) identifica la sesión; cada transición de estado se persiste en un backend (PostgreSQL por defecto, SQLite para desarrollo, Redis para caché); resume lee el último checkpoint.

La elección del backend importa:

- **PostgreSQL**: durable, consultable, sobrevive a los despliegues. Por defecto en LangGraph.
- **SQLite**: solo desarrollo local; pierde datos entre hosts.
- **Redis**: rápido pero efímero salvo que se configure AOF/snapshot.
- **Cloudflare Durable Objects**: distribuido de forma transparente; acotado por una clave única; sobrevive de horas a semanas.

### La entrada humana como estado de primera clase

El patrón propuesta-y-confirmación (Lección 15) exige un estado durable «en espera de humano». El workflow se pausa, la cola externa retiene la solicitud pendiente y una aprobación reanuda la ejecución exactamente desde ese punto. Sin durabilidad esto es de mejor esfuerzo; con ella, una aprobación que llega durante la noche hace que el workflow continúe por la mañana.

### La degradación de 35 minutos

METR observó que todas las clases de agentes medidas muestran decaimiento de la fiabilidad más allá de ~35 minutos de operación continua. Duplicar la duración de la tarea multiplica aproximadamente por cuatro la tasa de fallo. La ejecución durable no corrige esto; te permite ejecutar más tiempo de lo que el perfil de fiabilidad soporta. El patrón seguro consiste en combinar durabilidad con checkpoints que exigen HITL fresco al reingreso, y con kill switches de presupuesto (Lección 13) que acotan el cómputo total con independencia del tiempo de reloj.

### Cuándo la ejecución durable es la respuesta equivocada

- Ejecuciones de menos de unos pocos minutos sin entrada humana. Sobrecoste > beneficio.
- Recuperación de información estrictamente de solo lectura.
- Tareas donde la corrección exige completarse de principio a fin dentro de una única ventana de contexto (algunas tareas de razonamiento; algunas generaciones one-shot).

```figure
memory-consolidation
```

## Úsalo

`code/main.py` implementa un motor de ejecución durable mínimo en Python usando solo la stdlib. Soporta:

- El decorador `@activity`, que registra entradas y salidas en un registro de eventos JSON.
- Una función de workflow que secuencia las actividades.
- Una función `run_or_replay(workflow, event_log)` que hace replay de las actividades completadas sin volver a ejecutarlas.

El driver simula un workflow de tres actividades, se cae a mitad de la ejecución y muestra (a) un reintento ingenuo que vuelve a ejecutar todo frente a (b) un replay que ejecuta solo la actividad que faltaba.

## Póngalo en producción

`outputs/skill-durable-execution-review.md` revisa un despliegue propuesto de agente de larga duración para verificar la forma correcta de la ejecución durable: actividades, determinismo, backend de checkpoints, estado de entrada humana y política de HITL al reanudar.

## Ejercicios

1. Ejecuta `code/main.py`. Observa la diferencia en el número de ejecuciones de actividades entre el reintento ingenuo y el replay. Cambia el punto de fallo y muestra que el recuento del replay cambia en consecuencia.

2. Convierte el motor de juguete para que use `thread_id` explícitamente. Simula dos sesiones concurrentes que compartan el motor y confirma que sus registros de eventos no colisionan.

3. Toma una actividad del motor de juguete. Introduce un no determinismo (una marca de tiempo de reloj dentro de una decisión del workflow). Demuestra la divergencia en el replay. Explica cómo lo manejan los motores reales (registro de efectos secundarios, APIs `Workflow.now()`).

4. Lee el post de LangChain «Runtime behind production deep agents». Enumera cada estado que persiste el runtime y nombra qué modo de fallo cubre cada uno.

5. Diseña una política de checkpoints para una tarea de programación autónoma de 6 horas. ¿Dónde haces checkpoint? ¿Cómo se ve la reanudación tras un fallo? ¿Qué exige HITL fresco?

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|---|---|---|
| Workflow | «El script del agente» | Código de orquestación determinista; reproducible desde el registro de eventos |
| Actividad | «Un paso» | Unidad no determinista (llamada al LLM, llamada a una herramienta); registrada antes y después |
| Registro de eventos | «El almacén de respaldo» | Registro durable de cada transición de estado |
| Replay | «Reanudar» | Re-ejecutar el workflow; las actividades completadas devuelven los resultados registrados sin volver a ejecutarse |
| Checkpoint | «Punto de guardado» | Estado persistido indexado por thread_id; gana el último al reanudar |
| thread_id | «Clave de sesión» | Identificador que acota el estado durable |
| Degradación de 35 minutos | «Decaimiento de fiabilidad» | METR: la tasa de éxito cae ~cuadráticamente con el horizonte |
| No determinismo | «Deriva en el replay» | Tiempo de reloj, aleatoriedad, salida del LLM; debe registrarse como efecto secundario |

## Lecturas adicionales

- [Anthropic — Claude Code Agent SDK: agent loop](https://code.claude.com/docs/en/agent-sdk/agent-loop) — presupuesto, turnos y semántica de reanudación.
- [Microsoft — Agent Framework: intervención humana y puntos de control](https://learn.microsoft.com/en-us/agent-framework/workflows/human-in-the-loop) — forma de RequestInfoEvent.
- [LangChain — The Runtime Behind Production Deep Agents](https://www.langchain.com/conceptual-guides/runtime-behind-production-deep-agents) — requisitos concretos del runtime.
- [Integración de OpenAI Agents SDK + Temporal (anuncio de Trigger.dev)](https://trigger.dev) — forma de la actividad para las llamadas al LLM.
- [Anthropic — Measuring agent autonomy in practice](https://www.anthropic.com/research/measuring-agent-autonomy) — la referencia sobre la degradación de 35 minutos.