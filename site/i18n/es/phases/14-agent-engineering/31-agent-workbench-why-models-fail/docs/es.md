# Entornos de trabajo para agentes: por qué fallan incluso los modelos avanzados

> Un modelo capaz no basta. Los agentes fiables necesitan un workbench: instrucciones, estado, alcance, feedback, verificación, revisión y handoff. Quítalas y hasta un modelo frontera produce trabajo que no es seguro poner en producción.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14 · 01 (Bucle de agente), Fase 14 · 26 (Modos de fallo)
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Separar la capacidad del modelo de la fiabilidad de la ejecución.
- Nombrar las siete superficies del workbench que deciden si un agente llega a producción.
- Comparar una ejecución solo con prompt frente a una ejecución guiada por workbench en una tarea de repositorio pequeña.
- Producir un informe de modos de fallo que mapee cada superficie ausente al síntoma que causó.

## El problema

Dejas un modelo frontera dentro de un repositorio real y le pides que añada validación de entradas. Abre cuatro archivos, escribe código plausible, declara éxito y se detiene. Ejecutas los tests. Dos fallan. Toca un tercer archivo que no tenía nada que ver con la validación. No hay registro de qué asumió el agente, qué probó primero ni qué queda por hacer.

El modelo no se equivocó sobre Python. Se equivocó sobre el trabajo. No tenía ni idea de qué contaba como terminado, dónde tenía permitido escribir, qué tests eran los autoritativos ni cómo se suponía que la siguiente sesión debía retomar.

Esto no es un bug del modelo. Es un bug del workbench. A la superficie alrededor del agente le faltan las piezas que convierten una generación de una sola pasada en ingeniería fiable y reanudable.

## El concepto

Un workbench es el entorno operativo que envuelve al modelo durante una tarea. Tiene siete superficies:

| Superficie | Qué contiene | Fallo cuando falta |
|---------|-----------------|----------------------|
| Instrucciones | Reglas de arranque, acciones prohibidas, definición de terminado | El agente adivina qué significa llegar a producción |
| Estado | Tarea actual, archivos tocados, bloqueos, siguiente acción | Cada sesión reinicia desde cero |
| Alcance | Archivos permitidos, archivos prohibidos, criterios de aceptación | Las ediciones se filtran a código no relacionado |
| Feedback | Salida real de comandos capturada dentro del bucle | El agente declara éxito ante un 400 |
| Verificación | Tests, lint, prueba de humo, comprobación de alcance | "Se ve bien" llega a main |
| Revisión | Una segunda pasada con un rol distinto | El constructor corrige sus propios deberes |
| Handoff | Qué cambió, por qué, qué queda | La siguiente sesión redescubre todo |

El workbench es independiente del modelo. Puedes cambiar el modelo y conservar las superficies. No puedes cambiar las superficies y conservar la fiabilidad.

```mermaid
flowchart LR
  Task[Tarea] --> Scope[Contrato de alcance]
  Scope --> State[Memoria del repositorio]
  State --> Agent[Bucle del agente]
  Agent --> Feedback[Resultados de la ejecución]
  Feedback --> Verify[Control de verificación]
  Verify --> Review[Revisor]
  Review --> Handoff[Traspaso]
  Handoff --> State
```

El bucle se cierra sobre el archivo de estado, no sobre el historial de chat. El chat es volátil. El repositorio es el system of record.

### Workbench frente a ingeniería de prompts

El prompting le dice al modelo qué quieres en este turno. Un workbench le dice al modelo cómo hacer trabajo a lo largo de varios turnos y varias sesiones. La mayoría de las historias de fallos de agentes son fallos de workbench disfrazados de ingeniería de prompts.

### Workbench frente a framework

Un framework te da un runtime (LangGraph, AutoGen, Agents SDK). Un workbench le da al agente un lugar donde trabajar dentro de ese runtime. Necesitas ambos. Esta mini-ruta trata sobre el segundo.

### Razonar a partir de primitivas, no a partir de taxonomías de proveedores

Ahora mismo hay mucha literatura sobre "harness engineering". Addy Osmani, OpenAI, Anthropic, LangChain, Martin Fowler, MongoDB, HumanLayer, Augment Code, Thoughtworks, la awesome list de walkinglabs y un goteo constante de piezas en Medium y Hacker News lo están difundiendo. Discrepan sobre dónde está el límite de qué es un harness, qué está dentro del alcance y qué vocabulario usar. No necesitamos tomar partido. Las siete superficies son una capa de UX; debajo de cada workbench está el mismo conjunto de primitivas de sistemas distribuidos que sostiene cualquier backend fiable.

Quita la etiqueta de agente por un momento. Una ejecución de agente es computación que cruza tiempo, procesos y máquinas. Para hacerla fiable necesitas las mismas primitivas que necesita cualquier sistema de producción.

| Primitiva | Qué es | Qué sostiene para un agente |
|-----------|------------|------------------------------|
| Función | Handler tipado. Pura cuando es posible. Es dueña de sus entradas y salidas. | Una llamada a herramienta, una comprobación de regla, un paso de verificación, una invocación al modelo |
| Worker | Proceso de larga vida que posee una o más funciones y un ciclo de vida | El constructor, el revisor, el verificador, un servidor MCP |
| Trigger | Fuente de eventos que invoca una función | Tic del bucle del agente, petición HTTP, mensaje de cola, cron, cambio de archivo, hook |
| Runtime | La frontera que decide qué se ejecuta dónde, con qué timeouts y recursos | El proceso de Claude Code, el runtime de LangGraph, un contenedor de worker |
| HTTP / RPC | El cable entre quien llama y el worker | Protocolo de tool-call, petición MCP, API del modelo |
| Cola | Buffer duradero entre trigger y worker; back-pressure, reintento, idempotencia | El tablero de tareas, el log de feedback, la bandeja de revisión |
| Persistencia de sesión | Estado que se conserva tras fallos, reinicios y cambios de modelo | `agent_state.json`, checkpoints, almacenes KV, el propio repositorio |
| Política de autorización | Quién puede llamar a qué función con qué alcance | Archivos permitidos/prohibidos, fronteras de aprobación, listas de capacidades MCP |

Ahora mapea las siete superficies del workbench sobre esas primitivas.

- **Instrucciones** — política + metadatos de función. Las reglas son comprobaciones (funciones). El router (`AGENTS.md`) es una política adjunta al arranque del runtime.
- **Estado** — persistencia de sesión. Un almacén por clave que el runtime lee en cada paso. Archivo, KV o base de datos; importa la semántica de la persistencia, no importa el backend de almacenamiento.
- **Alcance** — política de autorización por tarea. Los globs de permitidos/prohibidos son una ACL. Las aprobaciones requeridas son una retícula de permisos.
- **Feedback** — registro de invocaciones escrito en una cola. Cada llamada a shell es un registro: durable y reproducible.
- **Verificación** — una función. Determinista sobre sus entradas. Se dispara al cerrar la tarea. Falla cerrada.
- **Revisión** — un worker separado con autorización de solo lectura sobre los artefactos del constructor y de solo escritura sobre los informes de revisión.
- **Handoff** — un registro durable emitido por un trigger de fin de sesión. El trigger de arranque de la siguiente sesión lo lee.

El propio bucle del agente es un worker que consume eventos (mensaje del usuario, resultado de herramienta, tic del temporizador), llama a funciones (el modelo y luego las herramientas que el modelo elige), escribe registros (estado, feedback) y emite triggers (verificar, revisar, handoff). Sin misterio; la misma forma que un procesador de jobs.

### Patrones en circulación, traducidos a primitivas

Todos los patrones de harness populares se reducen a las ocho primitivas. Tabla de traducción.

| Patrón de proveedor o comunidad | Qué es en realidad |
|------------------------------|--------------------|
| Ralph Loop (Claude Code, Codex, libro agentic_harness) — reinyectar la intención original en una ventana de contexto limpia cuando el agente intenta detenerse antes de tiempo | Un trigger que vuelve a encolar una tarea con un contexto limpio; la persistencia de sesión transporta el objetivo hacia adelante |
| Plan / Execute / Verify (PEV) | Tres workers, uno por rol, comunicándose vía estado y una cola entre fases |
| Separación harness-cómputo (OpenAI Agents SDK, abril de 2026) — dividir el plano de control del plano de ejecución | Reformulación de plano de control / plano de datos. Antecede en décadas a la etiqueta de agente |
| Open Agent Passport (OAP, marzo de 2026) — firmar y auditar cada llamada a herramienta contra una política declarativa antes de la ejecución | Una política de autorización aplicada por un worker de pre-acción, con una cola de auditoría firmada |
| Guides and Sensors (Birgitta Böckeler / Thoughtworks) — reglas de feedforward + observabilidad de feedback | Política de autorización + funciones de verificación + trazas de observabilidad |
| Compactación progresiva de 5 etapas (ingeniería inversa de Claude Code, abril de 2026) | Un worker de gestión de estado que corre de forma semejante a cron sobre la persistencia de sesión para mantenerla dentro de un presupuesto |
| Hooks / middleware (LangChain, Claude Code) — interceptar llamadas al modelo y a herramientas | Triggers + funciones envueltos alrededor de la ruta de invocación del runtime |
| Skills como Markdown con divulgación progresiva (Anthropic, Flue) | Un registro de funciones donde los metadatos de la función se cargan en el contexto just-in-time |
| Agentes sandbox (Codex, Sandcastle, Vercel Sandbox) | El plano de cómputo: un runtime con filesystem, red y ciclo de vida aislados |
| Servidores MCP | Workers que exponen funciones sobre un RPC estable, con listas de capacidades como autorización |

Cada entrada de esa tabla es la comunidad de agentes llegando a una primitiva que ya tenía nombre en sistemas distribuidos y dándole uno nuevo. Etiquetas útiles para marketing; no útiles como vocabulario de ingeniería.

### Lo que dicen realmente las evidencias

La tesis de que el harness importa más que el modelo tiene ahora números detrás. Vale la pena conocerlos, porque también son el único argumento honesto contra "solo espera a un modelo más inteligente".

- Terminal Bench 2.0 — mismo modelo; el cambio de harness llevó a un agente de código desde fuera del top 30 al puesto cinco (LangChain, *Anatomy of an Agent Harness*).
- Vercel — eliminó el 80% de las herramientas de su agente; la tasa de éxito saltó del 80% al 100% (MongoDB).
- Harvey — los agentes legales más que duplicaron su precisión solo con optimización del harness (MongoDB).
- El 88% de los proyectos empresariales de agentes de IA no llegan a producción. Los fallos se agrupan alrededor del runtime, no del razonamiento (preprints.org, *Harness Engineering for Language Agents*, marzo de 2026).
- Un estudio de benchmark de 2025 sobre tres frameworks populares de código abierto reportó ~50% de finalización de tareas; WebAgent de contexto largo se desplomó de 40-50% a menos del 10% en condiciones de contexto largo, sobre todo por bucles infinitos y pérdida de objetivo (ampliamente cubierto en escritos de principios de 2026).

La conclusión no es "el harness gana para siempre". Los modelos sí absorben con el tiempo los trucos del harness. La conclusión es que hoy, la ingeniería que soporta la carga está alrededor del modelo, no dentro de él, y las primitivas que soportan esa carga son las que todo sistema de producción siempre ha necesitado.

### Dónde se quedan cortos los escritos de los proveedores

Esta es la parte donde no hace falta ser diplomático.

- *Anatomy of an Agent Harness*, de LangChain, recorre los componentes centrales de un harness: prompts, herramientas, hooks, sandboxes, orquestación, memoria, skills, subagentes y un "bucle tonto" de runtime. No menciona colas, workers como unidad de despliegue, semántica de triggers, persistencia de sesión como un aspecto aparte, ni política de autorización. Trata el harness como un objeto que configuras, no como un sistema que despliegas.
- *Agent Harness Engineering*, de Addy Osmani, acierta con el encuadre `Agent = Model + Harness` y el patrón de trinquete, pero se queda corto a la hora de decir de qué está hecho un harness. Se lee como una postura, no como una especificación.
- Anthropic y OpenAI son quienes más profundizan en las superficies, pero se quedan dentro de sus propios runtimes. El anuncio de "harness-compute separation" en el Agents SDK de abril de 2026 es la primera pieza de proveedor que respalda explícitamente la división plano de control / plano de datos. Es una idea a nivel de primitiva, no una idea nueva.
- El libro agentic_harness trata el harness como un objeto de configuración (*Agentic Engineering*, de Jaymin West, capítulo 6) y su línea más fuerte es "el harness es la frontera de seguridad primaria en un sistema agéntico". Eso es solo la política de autorización, reformulada.
- Los hilos de Hacker News siguen llegando al mismo lugar. El hilo de abril de 2026 *The agent harness belongs outside the sandbox* argumenta que el harness debería situarse "más bien como un hipervisor que está fuera de todo y autoriza el acceso según el contexto y el usuario". Eso es, de nuevo, la política de autorización como un plano aparte.

No hace falta discrepar de ninguna de estas piezas para notar el hueco. Ellos están escribiendo descripciones de UX de un sistema que ya existe. Nosotros estamos escribiendo el sistema. Cuando el sistema se construye bien, las siete superficies se desprenden de las primitivas. Cuando se construye mal, ningún pulido de `AGENTS.md` arregla la cola que falta.

Así que cuando escuches "harness engineering" en otra parte, tradúcelo a primitivas. Los prompts y las reglas son política y funciones. El andamiaje es el runtime. Las salvaguardas son autorización + verificación. Los hooks son triggers. La memoria es persistencia de sesión. El Ralph Loop es volver a encolar. Los subagentes son workers. Los sandboxes son planos de cómputo. El vocabulario cambia; la ingeniería no. El workbench es la UX orientada al agente; el harness, en el sentido que sobrevive al próximo reencuadre de los proveedores, son funciones, workers, triggers, runtimes, colas, persistencia y política cableados correctamente.

```figure
wb-seven-surfaces
```

## Constrúyelo

`code/main.py` ejecuta dos veces una tarea de repositorio mínima. Primero solo con prompt, luego con las siete superficies cableadas. Mismo modelo, misma tarea. El script cuenta qué superficies faltaron en la ejecución fallida e imprime un informe de modos de fallo.

La tarea de repositorio es pequeña a propósito: añadir validación de entradas a un handler estilo FastAPI de un solo archivo y escribir un test que pase.

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

Salida: un log lado a lado de las dos ejecuciones, un `failure_modes.json` que resume la ejecución solo con prompt, y un veredicto de una línea para la ejecución con workbench.

El agente es un stub diminuto basado en reglas; lo importante son las superficies, no el modelo. A lo largo del resto de esta mini-ruta reconstruirás cada superficie como un artefacto real y reutilizable.

## Úsalo

Tres lugares donde las superficies del workbench ya existen en el mundo real, aunque nadie las llame así:

- **Claude Code, Codex, Cursor.** `AGENTS.md` y `CLAUDE.md` son la superficie de instrucciones. Los slash commands son alcance. Los hooks son verificación.
- **LangGraph, OpenAI Agents SDK.** Los checkpoints y los session stores son la superficie de estado. Los handoffs son la superficie de handoff.
- **CI en un repositorio real.** Tests, lint y comprobación de tipos son verificación. La plantilla de PR es el handoff. CODEOWNERS es la revisión.

La ingeniería de workbench es la disciplina de hacer esas superficies explícitas y reutilizables, en lugar de dejar que cada equipo las redescubra por su cuenta.

## Ponlo en producción

`outputs/skill-workbench-audit.md` es una skill portable que audita un repositorio existente en busca de las siete superficies del workbench e informa de cuáles faltan, cuáles son parciales y cuáles están sanas. Colócalo junto a cualquier setup de agente; te dice qué corregir primero.

## Ejercicios

1. Elige un repositorio donde ya ejecutes un agente. Puntúa las siete superficies de 0 (ausente) a 2 (sana). ¿Cuál es tu superficie más débil?
2. Extiende `main.py` para que la ejecución solo con prompt produzca también una afirmación falsa de "éxito". Verifica que el gate de verificación lo habría detectado.
3. Añade una octava superficie para tu propio producto. Justifica por qué no colapsa en una de las siete existentes.
4. Vuelve a ejecutar el script con otro stub de agente que alucine una escritura de archivo extra. ¿Qué superficie lo detecta primero?
5. Mapea los cinco modos de fallo recurrentes en la industria de la Fase 14 · 26 sobre las siete superficies. ¿Qué modo está diseñada a absorber cada superficie?

## Términos clave

| Término | Lo que dice la gente | Qué significa en realidad |
|------|----------------|------------------------|
| Workbench | "El setup" | Superficies diseñadas alrededor del modelo que hacen fiable el trabajo |
| Superficie | "Un documento" o "un script" | Una entrada con nombre, legible por máquina, que el agente lee o escribe en cada turno |
| System of record | "Las notas" | El archivo que el agente trata como verdad cuando el historial de chat ya no está |
| Definición de terminado | "Aceptación" | Una checklist objetiva respaldada en archivos que el agente no puede falsear |
| Auditoría de workbench | "Chequeo de preparación del repo" | Una pasada por las siete superficies que marca las piezas faltantes antes de que empiece el trabajo |

## Lecturas adicionales

Lee estas piezas como puntos de datos, no como autoridades. Cada una es una taxonomía parcial. Traduce de vuelta cada concepto a una primitiva (función, worker, trigger, runtime, HTTP/RPC, cola, persistencia, política) antes de decidir si lo adoptas.

Encuadres de proveedores:

- [Addy Osmani, Agent Harness Engineering](https://addyosmani.com/blog/agent-harness-engineering/) — `Agent = Model + Harness` y el patrón de trinquete; escaso en infraestructura
- [LangChain, The Anatomy of an Agent Harness](https://blog.langchain.com/the-anatomy-of-an-agent-harness/) — componentes centrales del harness: prompts, herramientas, hooks, orquestación, sandboxes, memoria, skills, subagentes, runtime; omite colas, despliegue y authz
- [OpenAI, Harness engineering: leveraging Codex in an agent-first world](https://openai.com/index/harness-engineering/) — la visión del equipo de Codex sobre las superficies alrededor de su runtime
- [OpenAI, Unrolling the Codex agent loop](https://openai.com/index/unrolling-the-codex-agent-loop/) — el bucle del agente reducido a un `while` sobre llamadas a funciones
- [Anthropic, Effective harnesses for long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents) — superficies de horizonte largo dentro de un runtime concreto
- [Anthropic, Harness design for long-running application development](https://www.anthropic.com/engineering/harness-design-long-running-apps) — notas de diseño aplicado
- [LangChain Deep Agents harness capabilities](https://docs.langchain.com/oss/python/deepagents/harness) — superficie de configuración del runtime

Piezas de practicantes con detalle utilizable:

- [Martin Fowler / Birgitta Böckeler, Harness engineering for coding agent users](https://martinfowler.com/articles/harness-engineering.html) — guides (feedforward) + sensors (feedback); el encuadre más limpio desde la teoría de control
- [HumanLayer, Skill Issue: Harness Engineering for Coding Agents](https://www.humanlayer.dev/blog/skill-issue-harness-engineering-for-coding-agents) — "no es un problema del modelo, es un problema de configuración"
- [MongoDB, The Agent Harness: Why the LLM Is the Smallest Part of Your Agent System](https://www.mongodb.com/company/blog/technical/agent-harness-why-llm-is-smallest-part-of-your-agent-system) — evidencias: Vercel del 80% al 100%, Harvey 2x de precisión, Terminal Bench del top 30 al top 5
- [Augment Code, Harness Engineering for AI Coding Agents](https://www.augmentcode.com/guides/harness-engineering-ai-coding-agents) — recorrido guiado que empieza por las restricciones
- [Sequoia podcast, Harrison Chase on Context Engineering Long-Horizon Agents](https://sequoiacap.com/podcast/context-engineering-our-way-to-long-horizon-agents-langchains-harrison-chase/) — preocupaciones de runtime por encima de las del modelo

Libros, papers e implementaciones de referencia:

- [Jaymin West, Agentic Engineering — Chapter 6: Harnesses](https://www.jayminwest.com/agentic-engineering-book/6-harnesses) — tratamiento con extensión de libro, trata el harness como la frontera de seguridad primaria
- [preprints.org, Harness Engineering for Language Agents (marzo de 2026)](https://www.preprints.org/manuscript/202603.1756) — encuadre académico como control / agencia / runtime
- [walkinglabs/awesome-harness-engineering](https://github.com/walkinglabs/awesome-harness-engineering) — lista de lecturas curada sobre contexto, evaluación, observabilidad y orquestación
- [ai-boost/awesome-harness-engineering](https://github.com/ai-boost/awesome-harness-engineering) — lista curada alternativa (herramientas, evals, memoria, MCP, permisos)
- [HKUDS/OpenHarness](https://github.com/HKUDS/OpenHarness) — harness de agente abierto con agente personal integrado

Hilos de Hacker News que vale la pena leer por los desacuerdos, no por el consenso:

- [HN: Effective harnesses for long-running agents](https://news.ycombinator.com/item?id=46081704)
- [HN: Improving 15 LLMs at Coding in One Afternoon. Only the Harness Changed](https://news.ycombinator.com/item?id=46988596)
- [HN: The agent harness belongs outside the sandbox](https://news.ycombinator.com/item?id=47990675) — aboga por la autorización como plano separado

Referencias cruzadas dentro de este currículo:

- Fase 14 · 23 — Convenciones GenAI de OpenTelemetry: la capa de observabilidad a la que apunta la literatura de sensors
- Fase 14 · 26 — Catálogo de modos de fallo que las siete superficies están diseñadas para absorber
- Fase 14 · 27 — Defensas frente a prompt injection que se sitúan en la primitiva de política de autorización
- Fase 14 · 29 — Runtimes de producción (cola, eventos, cron): dónde viven en el despliegue las primitivas de esta lección