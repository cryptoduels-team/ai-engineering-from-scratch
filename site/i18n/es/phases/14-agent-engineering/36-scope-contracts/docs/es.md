# Contratos de alcance y límites de tarea

> El modelo no sabe dónde termina el trabajo. Un contrato de alcance es un archivo por tarea que indica dónde comienza el trabajo, dónde termina y cómo revertir si se desborda. El contrato convierte "mantenerse dentro del alcance" de un deseo en una verificación.

**Tipo:** Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14 · 32 (Minimal Workbench), Fase 14 · 33 (Rules as Constraints)
**Tiempo:** ~50 minutos

## Objetivos de aprendizaje

- Redactar un contrato de alcance que un agente lee al inicio de la tarea y que un verificador lee al final de la tarea.
- Especificar archivos permitidos, archivos prohibidos, criterios de aceptación, plan de reversión y límites de aprobación.
- Implementar un verificador de alcance que compare un diff contra el contrato y marque las violaciones.
- Hacer que el desbordamiento del alcance sea visible, automático y revisable.

## El problema

Los agentes se desbordan. La tarea es "arreglar el bug de login". El diff toca la ruta de login, el helper de correo, el driver de la base de datos, el README y el script de release. Cada cambio tenía una razón plausible en el momento. Juntos forman un cambio distinto del que se revisó.

El desbordamiento del alcance es el modo de fallo menos monitoreado del trabajo con agentes, porque el agente narra cada paso de buena fe. La solución no es un prompt más estricto. La solución es un contrato en disco que diga qué se prometió y una verificación que compare el resultado con la promesa.

## El concepto

```mermaid
flowchart LR
  Task[Tarea] --> Contract[scope_contract.json]
  Contract --> Agent[Bucle del agente]
  Agent --> Diff[Cambios finales]
  Diff --> Checker[scope_checker.py]
  Contract --> Checker
  Checker --> Verdict{¿Dentro del alcance?}
  Verdict -- Sí --> Verify[Control de verificación]
  Verdict -- No --> Block[Bloquear y plantear una pregunta]
```

### Qué contiene un contrato de alcance

| Campo | Propósito |
|-------|-----------|
| `task_id` | Enlaza con la tarea en el tablero |
| `goal` | Una oración que el revisor puede verificar |
| `allowed_files` | Globs que el agente puede escribir |
| `forbidden_files` | Globs que el agente no debe tocar, ni siquiera por accidente |
| `acceptance_criteria` | Comandos de test o líneas de aserción que prueban que la tarea está terminada |
| `rollback_plan` | Un párrafo que el operador puede ejecutar si se requiere una detención |
| `approvals_required` | Acciones fuera del alcance que necesitan aprobación humana explícita |

Un contrato sin `forbidden_files` está incompleto. El espacio negativo es la mitad del contrato.

### Globs, no rutas literales

Los repositorios reales mueven archivos. Ancla los contratos a globs (`app/**/*.py`, `tests/test_signup*.py`) para que un refactor entre sesiones no invalide el contrato.

### La reversión es parte del alcance

Listar cómo revertir obliga al autor del contrato a pensar qué podría salir mal. Un contrato del que no se puede revertir es un contrato que no debería aprobarse.

### La verificación de alcance es una verificación de diff

El agente escribe un diff. El verificador lee el diff, los globs permitidos, los globs prohibidos y una lista de los comandos de aceptación que se ejecutaron. Cada violación es un hallazgo etiquetado que la compuerta de verificación puede rechazar.

### Dos alturas de alcance: la lista de features y el contrato de tarea

El contrato de alcance delimita una tarea. No delimita el proyecto. Un agente puede mantenerse perfectamente dentro del contrato para el arreglo del login y aun así, en el siguiente turno, decidir que el proyecto también necesita una página de configuración, un interruptor de modo oscuro y una reescritura del router. Nunca se le preguntó al contrato qué trabajo estaba dentro del alcance del proyecto, solo qué archivos estaban dentro del alcance de la tarea.

Esa segunda altura necesita su propia primitiva: un `feature_list.json` que el agente lee al inicio de la sesión. Es el backlog del proyecto como un archivo ordenado legible por máquina. El agente elige exactamente un feature cuyo `status` sea `todo`, escribe su `id` en el contrato de alcance activo y tiene prohibido iniciar un segundo feature en la misma sesión. "Un feature a la vez" deja de ser una línea del prompt que el agente puede racionalizar y pasar por alto, y pasa a ser un valor que lee del disco y una verificación que la compuerta hace cumplir.

```json
{
  "project": "knowledge-base",
  "active": "import-pdf",
  "features": [
    { "id": "import-pdf",   "status": "in_progress", "goal": "import a PDF into the library",        "done_when": "pytest tests/test_import.py && a sample PDF appears in the library view" },
    { "id": "full-text-search", "status": "todo",     "goal": "search document text and rank hits",   "done_when": "query returns ranked results with snippets" },
    { "id": "cite-answers", "status": "todo",         "goal": "answers carry source citations",        "done_when": "every answer renders at least one clickable citation" }
  ]
}
```

| Campo | Propósito |
|-------|-----------|
| `active` | El único feature que la sesión actual puede tocar; vacío significa elegir uno y fijarlo |
| `features[].id` | Slug estable al que apunta el `task_id` del contrato de alcance |
| `features[].status` | `todo`, `in_progress`, `done`, `blocked`; solo un `in_progress` a la vez |
| `features[].goal` | Una oración que el revisor puede verificar |
| `features[].done_when` | La línea de aceptación que cambia `in_progress` a `done` |

Dos reglas hacen que la lista sea estructural en lugar de decorativa. Primero, el invariante "a lo sumo un `in_progress`" es en sí mismo una verificación de arranque (Phase 14 · 33): si la lista muestra dos, la sesión se niega a arrancar hasta que un humano lo resuelva. Segundo, la lista de features es un archivo, no un mensaje de chat, porque el chat se desplaza fuera del contexto y el archivo persiste entre sesiones y entre agentes. El handoff (Phase 14 · 40) escribe el estado del feature terminado de vuelta en `done` para que la siguiente sesión abra sobre un tablero preciso, en lugar de volver a deducir qué queda.

El contrato y la lista se componen por mínimo privilegio, el mismo merge descrito más abajo: el `allowed_files` del contrato de tarea debe quedar dentro de lo que el feature activo toca, nunca fuera de ello.

```figure
wb-scope-bounce
```

## Constrúyelo

`code/main.py` implementa:

- Esquema `scope_contract.json` (subconjunto de JSON Schema, arrays de globs).
- Un parser de diff que convierte una lista de archivos tocados más una lista de comandos ejecutados en un `RunSummary`.
- Un `scope_check` que devuelve `(violations, in_scope, off_scope)` contra el contrato.
- Dos ejecuciones de demostración: una que se mantiene en el alcance y otra que se desborda. El verificador marca el desbordamiento indicando el archivo y la razón exactos.

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

Salida: el contrato, las dos ejecuciones, los veredictos por ejecución y un `scope_report.json` guardado.

## Patrones de producción en el mundo real

Un profesional que practica "specsmaxxing" (contratos de alcance en YAML antes de invocar al agente) reporta que la tasa de rabbit holes cayó de 52% a 21% en tres semanas sin cambiar el agente. El contrato hizo el trabajo, no el modelo. Tres patrones hacen que la mejora se consolide.

**Presupuestos de violaciones, no fallos binarios.** `agent-guardrails` (la compuerta de merge OSS que usan Claude Code, Cursor, Windsurf y Codex vía MCP) incluye un `violationBudget` por tarea: los desvíos menores de alcance dentro del presupuesto se muestran como advertencias; solo cuando el presupuesto se excede, la compuerta de merge se niega. Combínalo con `violationSeverity: "error" | "warning"`. El presupuesto es la diferencia entre una compuerta que sobrevive y una que el equipo que la odiaba termina desactivando.

**Asimetría de severidad por familia de rutas.** Las escrituras fuera de alcance hacia `docs/**` suelen ser `warn`; las escrituras fuera de alcance hacia `scripts/**`, `migrations/**`, `config/prod/**` siempre son `block`. Esta asimetría tiene que vivir en el contrato, no en el runtime, porque es específica del proyecto y cambia por tarea.

**Presupuestos de tiempo y de red junto a los presupuestos de archivos.** Un campo `time_budget_minutes` acota el tiempo de reloj (wall clock); el runtime se niega a continuar más allá de él sin una reaprobación. Una allowlist `network_egress` de hostnames evita que el agente llame en silencio a una API externa que no era parte de la tarea. Estas también son dimensiones de alcance; los globs de archivos son necesarios, no suficientes.

**Semántica de merge multi-contrato (mínimo privilegio).** Cuando aplican dos contratos de alcance (p. ej., un contrato de todo el proyecto más uno específico de tarea), el merge es: **intersecar** `allowed_files` (ambos contratos deben permitir la ruta), **unir** `forbidden_files` (cualquiera de los dos puede prohibir), `time_budget_minutes` es el más restrictivo (min), `approvals_required` se acumula. `network_egress` es `None` para no enforcement, `[]` para deny-all y `[...]` como allowlist; bajo el merge, `None` cede ante el otro lado, dos listas se intersecan y deny-all sigue siendo deny-all. Declara esto en el esquema del contrato para que el merge sea mecánico y revisable.

## Úsalo

Patrones de producción:

- **Comandos slash de Claude Code.** Un comando `/scope` escribe el contrato y lo fija como contexto de sesión. Los subagentes leen el contrato antes de actuar.
- **PRs de GitHub.** Publica el contrato como un archivo JSON en el cuerpo del PR o como un artefacto commiteado al repo. La CI ejecuta el verificador de alcance contra el diff de merge.
- **Interrupts de LangGraph.** Una violación de alcance dispara un interrupt; el handler le pregunta al humano si el contrato debe crecer o si el agente debe retroceder.

El contrato viaja con la tarea. Cuando la tarea se cierra, el contrato se archiva bajo `outputs/scope/closed/`.

## Ponlo en producción

`outputs/skill-scope-contract.md` genera un contrato de alcance para una descripción de tarea y un verificador que interpreta globs y corre en la CI sobre cada diff de agente.

## Ejercicios

1. Agrega un campo `network_egress` que liste los hosts externos permitidos. Rechaza las ejecuciones que toquen otros hosts.
2. Extiende el verificador para que falle de forma suave en `docs/**` y de forma dura en `scripts/**`. Justifica la asimetría.
3. Haz que el contrato derive `allowed_files` a partir de un campo `goal` usando un conjunto de reglas estático (sin LLM). ¿Qué sale mal en el primer caso límite?
4. Agrega un `time_budget_minutes` y rechaza continuar en cuanto el tiempo de reloj lo exceda.
5. Ejecuta dos contratos contra el mismo diff. ¿Cuál es la semántica de merge correcta cuando ambos aplican?

## Términos clave

| Término | Lo que se dice | Lo que en realidad significa |
|---------|----------------|------------------------------|
| Contrato de alcance | "El brief de la tarea" | JSON por tarea que lista archivos permitidos/prohibidos, aceptación y reversión |
| Desbordamiento del alcance | "También tocó..." | Archivos fuera del contrato modificados en la misma tarea |
| Plan de reversión | "Podemos revertir" | El runbook de un párrafo que el operador ejecuta para detener |
| Límite de aprobación | "Necesita aprobación" | Una acción listada en el contrato como sujeta a aprobación humana explícita |
| Verificación de diff | "Auditoría de rutas" | Comparar los archivos tocados contra los globs del contrato |

## Lecturas adicionales

- [Interrupciones para revisión humana en LangGraph](https://langchain-ai.github.io/langgraph/concepts/human_in_the_loop/)
- [Políticas de aprobación de herramientas del OpenAI Agents SDK](https://platform.openai.com/docs/guides/agents-sdk)
- [logi-cmd/agent-guardrails — compuertas de merge y validación de alcance](https://github.com/logi-cmd/agent-guardrails) — presupuestos de violaciones, niveles de severidad
- [Dev|Journal, Prevenir el drift de configuración de agentes de IA con pruebas de contrato de agente](https://earezki.com/ai-news/2026-05-05-i-built-a-tiny-ci-tool-to-keep-ai-agent-configs-from-drifting-in-my-repo/) — modo `--strict` sin dependencias externas
- [Agentic Coding Is Not a Trap (logs de producción)](https://dev.to/jtorchia/agentic-coding-is-not-a-trap-i-answered-the-viral-hn-post-with-my-own-production-logs-33d9) — evidencia del specsmaxxing: 52% → 21%
- [Globs de permisos de OpenCode](https://opencode.ai/docs/agents/) — alcance por permiso de grano fino
- [Knostic, Seguridad de agentes de codificación con IA: modelos de amenaza y estrategias de protección](https://www.knostic.ai/blog/ai-coding-agent-security) — el alcance como parte del mínimo privilegio
- [Augment Code, Plantilla de especificación de IA](https://www.augmentcode.com/guides/ai-spec-template) — sistema de límites de tres niveles (must/ask/never)
- Phase 14 · 27 — defensas contra la inyección de prompts que se combinan con los candados de alcance
- Phase 14 · 33 — el conjunto de reglas que este contrato especializa por tarea
- Phase 14 · 38 — la compuerta de verificación en la que reporta el verificador