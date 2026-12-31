# Patrón Supervisor / Orquestador-Trabajador

> Un agente líder planifica y delega; los trabajadores especializados ejecutan en contextos paralelos y reportan de vuelta. Este es el patrón detrás del sistema Research de Anthropic (Claude Opus 4 como líder, Sonnet 4 como subagentes), medido en +90.2% frente a un Opus 4 de agente único en evaluaciones internas de investigación. La publicación de ingeniería de Anthropic reporta que el 80% de la varianza en BrowseComp se explica solo por el uso de tokens — multiagente gana en gran parte porque cada subagente obtiene una ventana de contexto fresca. Esta lección construye el patrón supervisor a partir de las primitivas y cubre las lecciones de ingeniería de 2026 de despliegues en producción.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib, `threading`), TypeScript
**Prerrequisitos:** Fase 16 · 04 (Modelo Primitivo)
**Tiempo:** ~75 minutos

## Problema

La investigación es la tarea prototípica en la que fracasan los sistemas de agente único. Preguntas «¿qué cambió en los sistemas multiagente entre 2023 y 2026?». Un agente único lee cinco artículos secuencialmente, llena la mitad de su contexto con su texto y luego tiene que razonar sobre todos ellos en conjunto. Cuando llega al quinto, ya olvidó el primero. No puede paralelizar.

El patrón supervisor corrige esto: un agente líder planifica la búsqueda, delega cada subpregunta a un trabajador y sintetiza. Cada trabajador recibe su propia ventana de 200k tokens para una pregunta acotada. El líder nunca ve los artículos en bruto — solo los resúmenes de los trabajadores.

El sistema Research de Anthropic en producción reporta +90.2% en evaluaciones internas de investigación frente a un único Opus 4. La misma publicación señala que el 80% de la varianza en BrowseComp se explica por el *uso de tokens solamente*. El contexto fresco por subagente es el mecanismo principal.

## Concepto

### El patrón

```
                 ┌──────────────┐
                 │   Lead       │  plans, decomposes,
                 │  (Opus 4)    │  synthesizes
                 └──┬────┬───┬──┘
                    │    │   │
            ┌───────┘    │   └───────┐
            ▼            ▼           ▼
      ┌─────────┐  ┌─────────┐  ┌─────────┐
      │ Worker1 │  │ Worker2 │  │ Worker3 │
      │(Sonnet) │  │(Sonnet) │  │(Sonnet) │
      └─────────┘  └─────────┘  └─────────┘
         fresh       fresh        fresh
         context     context      context
```

El líder nunca lee el material en bruto. Los trabajadores nunca ven el trabajo de los demás hasta que el líder sintetiza. Cada flecha es un handoff con un artefacto acotado.

### Por qué sale ganando

Tres mecanismos:

1. **Contexto fresco por subagente.** Un trabajador que explora «el legado de FIPA-ACL» no carga los 40k tokens que el líder gastó planificando. Obtiene una ventana de 200k para una sola pregunta.
2. **Especialización vía prompt.** El prompt del líder es «descompón y sintetiza», no «investiga». El prompt de cada trabajador es acotado: «encuentra qué cambió en X». Prompts enfocados producen salidas enfocadas.
3. **Paralelismo.** Los trabajadores se ejecutan concurrentemente. El tiempo wall-clock es aproximadamente `max(worker_times) + plan + synthesis`, no `sum(worker_times)`.

### Lecciones de ingeniería (Anthropic 2025)

La publicación de Anthropic lista varias lecciones de producción que siguen vigentes en 2026:

- **Escalar el esfuerzo a la complejidad de la consulta.** Consultas simples: un agente, 3-10 llamadas a herramientas. Consultas complejas: 10+ agentes. El líder debe estimar esto, no quien invoca.
- **Primero amplio, luego acotado.** Descompón primero en subpreguntas amplias y luego genera más trabajadores por subpregunta si la respuesta amerita profundidad.
- **Despliegues rainbow.** Los agentes son de larga duración y mantienen estado. El blue-green tradicional no funciona. Anthropic usa rainbow: despliegue gradual de versiones nuevas mientras las antiguas drenan.
- **El uso de tokens domina.** Multiagente consume ~15× los tokens de un agente único. Ejecútalo solo cuando el valor de la tarea justifica el costo.

### El giro nativo de grafos

LangGraph publicó originalmente una biblioteca `langgraph-supervisor` con un helper de alto nivel `create_supervisor`. En 2025 LangChain trasladó la recomendación hacia implementar el patrón supervisor directamente vía tool-calling, porque las llamadas a herramientas dan más control sobre *lo que el supervisor ve* (ingeniería de contexto). La biblioteca sigue funcionando; la documentación ahora recomienda la forma tool-calling.

### Los modos de fallo

- **El líder alucina el plan.** Si el líder genera subpreguntas que no descomponen la pregunta real, los trabajadores hacen investigación precisa sobre el objetivo equivocado.
- **Los trabajadores sobre-exploran.** Sin límites de alcance explícitos, los trabajadores se desvían más allá de su subpregunta asignada y contaminan el paso de síntesis.
- **Conflictos de síntesis.** Dos trabajadores devuelven hechos contradictorios. El líder debe o volver a preguntar (añadir una ronda) o señalar el desacuerdo explícitamente. Elegir un lado en silencio es el peor fallo: el usuario nunca se entera de que hubo desacuerdo.

### Cuando el supervisor no es adecuado

- **Tareas secuenciales.** Si el paso 2 literalmente necesita la salida del paso 1, el paralelismo no aporta nada. Usa un pipeline (CrewAI Sequential, grafo lineal de LangGraph).
- **Consultas simples.** Un agente único las maneja más rápido y más barato. Usa la comprobación de «escalar el esfuerzo» del líder antes de generar trabajadores.
- **Determinismo estricto.** El supervisor usa delegación seleccionada por LLM. Los grafos estáticos son mejores cuando la auditoría/replay importan más que la adaptabilidad.

```figure
supervisor-hierarchy
```

## Constrúyelo

`code/main.py` implementa un supervisor de tres trabajadores paralelos usando `threading`. El líder descompone una consulta en subpreguntas, los trabajadores se ejecutan concurrentemente sobre cada subpregunta y el líder sintetiza. Sin LLMs reales — los trabajadores están programados para simular fetch-and-summarize.

Estructura clave:

- `Lead.plan(query)` divide una consulta en 3 subpreguntas.
- `Worker.run(sub_q)` devuelve un resumen falso (en producción podría ser cualquier agente que usa herramientas).
- `Lead.run(query)` lanza los trabajadores en hilos, hace el join y sintetiza.

Ejecutar:

```
python3 code/main.py
npx tsx code/main.ts
```

La salida muestra el plan, las trazas paralelas de los trabajadores con marcas de tiempo de inicio/fin, y la síntesis final. Se ven las ganancias de tiempo wall-clock: tres trabajadores de 0.3 segundos corren en ~0.35 segundos, no 0.9.

## Úsalo

`outputs/skill-supervisor-designer.md` toma una consulta de usuario y produce un diseño de patrón supervisor: prompt de sistema del líder, roles de los trabajadores, reglas de descomposición en subpreguntas y la plantilla de síntesis. Usa esto antes de construir un nuevo sistema de agentes de tipo investigación.

## Sácalo a producción

Lista de verificación antes de desplegar un patrón supervisor:

- **Emparejamiento de modelos.** El líder en un modelo de nivel de razonamiento (clase Opus, clase `o3`). Los trabajadores en un modelo más rápido y barato (Sonnet, `o4-mini`).
- **Timeout del trabajador.** Cualquier trabajador que exceda 2× el tiempo de ejecución mediano se elimina; el líder o lo regenera con un alcance más acotado o continúa sin él.
- **Tope de tokens por trabajador.** Un límite duro (digamos, 10× la entrada esperada de la síntesis) evita que un trabajador descontrolado agote el presupuesto.
- **Observabilidad.** Traza el plan del líder, las llamadas a herramientas de cada trabajador y la síntesis. Es la base de cualquier depuración a posteriori.
- **Despliegue rainbow.** Los agentes con estado de larga duración necesitan una transición de versiones gradual, no un hot swap.

## Ejercicios

1. Ejecuta `code/main.py` y luego modifica el líder para generar 5 trabajadores en lugar de 3. Observa el efecto en el tiempo wall-clock. ¿Con qué número de trabajadores el overhead de generación supera el ahorro del paralelismo en esta demo?
2. Implementa un timeout de trabajador: mata cualquier trabajador que tarde más de 0.5 segundos y haz que el líder sintetice los resultados restantes. ¿Qué observabilidad necesitas para saber que se cortó a un trabajador?
3. Añade un paso de detección de conflictos a la síntesis del líder: si dos trabajadores devuelven respuestas contradictorias, el líder registra el desacuerdo en lugar de elegir uno. ¿Cómo detectas la contradicción sin llamar a un LLM?
4. Lee la publicación de ingeniería sobre el sistema Research de Anthropic. Enumera tres prácticas que esta demo de juguete necesitaría adoptar para correr en producción.
5. Compara el `create_supervisor` de LangGraph (legacy) con la nueva recomendación de tool-calling. ¿Cuál te da mejor control sobre lo que el supervisor ve? ¿Por qué Anthropic pasa explícitamente solo las sub-respuestas y no el contexto en bruto de los trabajadores a la síntesis?

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|----------------|------------------------|
| Supervisor | «Agente líder» | Un agente orquestador que planifica, delega y sintetiza. No hace el trabajo por sí mismo. |
| Trabajador | «Subagente» | Un agente enfocado invocado por el supervisor con un alcance acotado y su propia ventana de contexto. |
| Orquestador-trabajador | «Patrón supervisor» | Lo mismo, con otro nombre. La literatura de 2026 usa ambos. |
| Contexto fresco | «Ventana limpia» | El contexto de un trabajador empieza desde su prompt de sistema y su pregunta asignada, no desde el historial del líder. |
| Despliegue rainbow | «Despliegue gradual» | Los agentes con estado de larga duración necesitan drenar-y-reemplazar versionado, no blue-green. |
| Dominancia de tokens | «El contexto es la variable» | El 80% de la varianza en evaluaciones de investigación proviene de los tokens totales usados, no de la elección del modelo, según Anthropic. |
| Escalar el esfuerzo | «Ajustar el número de agentes a la complejidad» | El líder estima la dificultad de la consulta y genera 1 vs 10+ trabajadores en consecuencia. |
| Conflicto de síntesis | «Los trabajadores discrepan» | Dos trabajadores devuelven hechos contradictorios; el líder debe hacer visible el desacuerdo, no elegir uno en silencio. |

## Lecturas adicionales

- [Anthropic engineering — How we built our multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system) — la referencia de producción del patrón supervisor
- [LangGraph workflows and agents](https://docs.langchain.com/oss/python/langgraph/workflows-agents) — el supervisor por tool-calling es ahora la forma recomendada
- [LangGraph supervisor reference](https://reference.langchain.com/python/langgraph-supervisor) — el helper legacy, todavía usado en producción en 2026
- [OpenAI cookbook — Orchestrating Agents: Routines and Handoffs](https://developers.openai.com/cookbook/examples/orchestrating_agents) — variante de supervisor basada en handoffs