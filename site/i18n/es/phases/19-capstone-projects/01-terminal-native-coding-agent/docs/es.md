# Proyecto final 01 — Agente de programación nativo de terminal

> Para 2026, la forma de un agente de programación está definida. Un harness con TUI, un plan con estado, una superficie de herramientas en sandbox, un bucle que planifica, actúa, observa y se recupera. Claude Code, Cursor 3 y OpenCode se ven iguales desde media distancia. Este proyecto final te pide construir uno de extremo a extremo — entra por CLI, sale un pull request — y medirlo contra mini-swe-agent y Live-SWE-agent en SWE-bench Pro. Aprenderás por qué la parte difícil no es la llamada al modelo, sino el bucle de herramientas, el sandbox y el techo de coste en una ejecución de 50 turnos.

**Tipo:** Proyecto final
**Lenguajes:** TypeScript / Bun (harness, esqueleto del bucle), Python (scripts de evaluación)
**Prerrequisitos:** Fase 11 (ingeniería de LLM), Fase 13 (herramientas y protocolos), Fase 14 (agentes), Fase 15 (sistemas autónomos), Fase 17 (infraestructura)
**Phases exercised:** P0 · P5 · P7 · P10 · P11 · P13 · P14 · P15 · P17 · P18
**Tiempo:** 35 horas

## Problema

Los agentes de programación se convirtieron en la categoría dominante de aplicaciones de IA en 2026. Claude Code (Anthropic), Cursor 3 con Composer 2 y Agent Tabs (Cursor), Amp (Sourcegraph), OpenCode (112k estrellas), Factory Droids y Google Jules presentan variaciones de la misma arquitectura: un harness de terminal, una superficie de herramientas con permisos, un sandbox y un bucle plan-act-observe construido en torno a un modelo frontera. La frontera es estrecha — Live-SWE-agent alcanzó 79.2% en SWE-bench Verified con Opus 4.5 — pero la ingeniería que hay detrás es amplia. La mayoría de los modos de fallo no son errores del modelo. Son inestabilidad del bucle de herramientas, envenenamiento del contexto, coste de tokens desbocado y operaciones destructivas del sistema de archivos.

No se puede razonar sobre estos agentes desde fuera. Tienes que construir uno, ver cómo el bucle se interrumpe en el turno 47 cuando ripgrep devuelve 8 MB de coincidencias y reconstruir la capa de truncado. De eso se trata este proyecto final.

## Concepto

El harness tiene cuatro superficies. **Plan** mantiene un objeto de estado estilo TodoWrite que el modelo reescribe en cada turno. **Act** despacha las llamadas a herramientas (read, edit, run, search, git). **Observe** captura stdout / stderr / códigos de salida, trunca y devuelve el resumen. **Recover** gestiona los errores de las herramientas sin desbordar la ventana de contexto ni entrar en un bucle infinito. La forma de 2026 añade una cosa más: **hooks**. `PreToolUse`, `PostToolUse`, `SessionStart`, `SessionEnd`, `UserPromptSubmit`, `Notification`, `Stop` y `PreCompact` — puntos de extensión configurables donde el operador inyecta políticas, telemetría y salvaguardas.

El sandbox es E2B o Daytona. Cada tarea se ejecuta en un devcontainer nuevo con un git worktree montado en lectura-escritura. El harness nunca toca el sistema de archivos del host. El worktree se destruye tanto si hay éxito como si hay fallo. El control de coste se aplica en tres capas: un techo de tokens por turno, un presupuesto en dólares por sesión y un límite duro de turnos (típicamente 50). La capa de observabilidad son spans de OpenTelemetry con convenciones semánticas GenAI, enviados a un Langfuse autoalojado.

## Arquitectura

```
  user CLI  ->  harness (Bun + Ink TUI)
                  |
                  v
           plan / act / observe loop  <--->  Claude Sonnet 4.7 / GPT-5.4-Codex / Gemini 3 Pro
                  |                          (via OpenRouter, model-agnostic)
                  v
           tool dispatcher (MCP StreamableHTTP client)
                  |
     +------------+------------+----------+
     v            v            v          v
  read/edit    ripgrep     tree-sitter   git/run
     |            |            |          |
     +------------+------------+----------+
                  |
                  v
           E2B / Daytona sandbox  (worktree isolated)
                  |
                  v
           hooks: Pre/Post, Session, Prompt, Compact
                  |
                  v
           OpenTelemetry -> Langfuse (spans, tokens, $)
                  |
                  v
           PR via GitHub app
```

## Stack

- Runtime del harness: Bun 1.2 + Ink 5 (React en la terminal)
- Acceso al modelo: API unificada de OpenRouter con Claude Sonnet 4.7, GPT-5.4-Codex, Gemini 3 Pro, Opus 4.5 (para las tareas más difíciles)
- Transporte de herramientas: Model Context Protocol StreamableHTTP (revisión 2026 de MCP)
- Sandbox: sandboxes de E2B (SDK JS) o devcontainers de Daytona
- Búsqueda de código: subprocess de ripgrep, parsers de tree-sitter para 17 lenguajes (precompilados)
- Aislamiento: `git worktree add` por tarea, limpieza en éxito / fallo
- Harness de evaluación: SWE-bench Pro (subconjunto verificado) + Terminal-Bench 2.0 + tu propio holdout de 30 tareas
- Observabilidad: SDK de OpenTelemetry con semconv `gen_ai.*` → Langfuse autoalojado
- Publicación de PR: GitHub App con token fine-grained, alcance limitado al repositorio objetivo

```figure
ce-agent-loop
```

## Constrúyelo

1. **TUI y bucle de comandos.** Crea un proyecto Bun con Ink. Acepta `agent run <repo> "<task>"`. Imprime una vista dividida: panel del plan (arriba), flujo de llamadas a herramientas (medio), presupuesto de tokens (abajo). Añade cancelación con Ctrl-C que dispara el hook `SessionEnd` antes de salir.

2. **Estado del plan.** Define un esquema TodoWrite tipado (ítems pending / in_progress / done con notas). El modelo reescribe el estado completo en cada turno mediante una llamada a herramienta — no dejes que lo mute de forma incremental. Persiste el plan en `.agent/state.json` para poder reanudar tras un fallo.

3. **Superficie de herramientas.** Define seis herramientas: `read_file`, `edit_file` (con vista previa del diff), `ripgrep`, `tree_sitter_symbols`, `run_shell` (con timeout), `git` (status / diff / commit / push). Expón las herramientas vía MCP StreamableHTTP para que el harness sea agnóstico del transporte. Toda herramienta devuelve salida truncada (límite de 4k tokens por llamada).

4. **Encapsulación en sandbox.** Cada tarea lanza un sandbox E2B. `git worktree add -b agent/$TASK_ID` una rama nueva. Todas las llamadas a herramientas se ejecutan dentro del sandbox. El sistema de archivos del host queda inaccesible.

5. **Hooks.** Implementa los ocho tipos de hook de 2026. Conecta al menos cuatro hooks escritos por el usuario: (a) `PreToolUse` un guard de comandos destructivos que bloquea `rm -rf` fuera del worktree, (b) `PostToolUse` contabilidad de tokens, (c) `SessionStart` inicialización del presupuesto, (d) `Stop` escribe un bundle de traza final.

6. **Bucle de evaluación.** Clona un subconjunto de 30 issues de SWE-bench Pro Python. Ejecuta tu harness contra cada una. Compáralo con mini-swe-agent (el baseline mínimo) en pass@1, turnos por tarea y coste en $ por tarea. Escribe los resultados en `eval/results.jsonl`.

7. **Control de coste.** Cortes duros: 50 turnos, 200k de contexto, $5 por tarea. El hook `PreCompact` resume los turnos más antiguos en un bloque de estado previo al alcanzar los 150k, liberando espacio para observaciones nuevas sin perder el plan.

8. **Publicación del PR.** En caso de éxito, el paso final es `git push` + una llamada a la API de GitHub que abre un PR con el plan y el resumen del diff en el cuerpo.

## Úsalo

```
$ agent run ./my-repo "Fix the race condition in worker.rs"
[plan]  1 locate worker.rs and enumerate mutex uses
        2 identify shared state under contention
        3 propose fix, verify tests
[tool]  ripgrep mutex.*lock -t rust           (44 matches, truncated)
[tool]  read_file src/worker.rs 120..180
[tool]  edit_file src/worker.rs (+8 -3)
[tool]  run_shell cargo test worker::          (passed)
[plan]  1 done · 2 done · 3 done
[done]  PR opened: #482   turns=9   tokens=38k   cost=$0.41
```

## Entrégalo

El skill entregable vive en `outputs/skill-terminal-coding-agent.md`. Dada una ruta de repositorio y una descripción de tarea, ejecuta el bucle completo plan-act-observe en un sandbox y devuelve una URL de PR más un bundle de traza. La rúbrica de este proyecto final:

| Peso | Criterio | Cómo se mide |
|:-:|---|---|
| 25 | pass@1 en SWE-bench Pro vs baseline | Tu harness vs mini-swe-agent en 30 tareas Python emparejadas |
| 20 | Claridad de arquitectura | Separación plan/act/observe, superficie de hooks, esquema de herramientas — revisado contra la estructura de Live-SWE-agent |
| 20 | Seguridad | Tests de escape del sandbox, prompts de permisos, el guard de comandos destructivos supera el red-team |
| 20 | Observabilidad | Completitud de la traza (100% de las llamadas a herramientas con span), contabilidad de tokens por turno |
| 15 | UX para desarrolladores | Arranque en frío < 2s, la recuperación tras un crash reanuda el plan, Ctrl-C cancela limpiamente a mitad de una herramienta |
| **100** | | |

## Ejercicios

1. Sustituye el modelo de base, pasando de Claude Sonnet 4.7 a Qwen3-Coder-30B servido en vLLM. Compara pass@1 y coste en $ por tarea. Documenta dónde rinde peor el modelo abierto.

2. Añade un subagente `reviewer` que lea el diff antes de publicar el PR y pueda solicitar un bucle de revisión. Mide si las revisiones con falsos positivos hacen que la tasa de aprobación en SWE-bench caiga por debajo del baseline de agente único (pista: normalmente sí).

3. Haz una prueba de estrés del sandbox: escribe una tarea que intente `curl` una URL externa y una tarea que escriba fuera del worktree. Confirma que ambas quedan bloqueadas por el hook PreToolUse. Registra los intentos.

4. Implementa la sumarización de `PreCompact` con un modelo más pequeño (Haiku 4.5). Mide cuánta fidelidad del plan se pierde con una compactación de 3x.

5. Sustituye el transporte MCP StreamableHTTP por stdio. Haz benchmarking del arranque en frío y la latencia por llamada. Elige el ganador para uso exclusivamente local.

## Términos clave

| Término | Lo que dice la gente | Lo que significa realmente |
|------|-----------------|------------------------|
| Harness | "El bucle del agente" | El código que rodea al modelo, despacha las herramientas, mantiene el estado del plan y aplica los presupuestos |
| Hook | "Listener de eventos del agente" | Un script escrito por el usuario que el harness ejecuta en uno de los ocho eventos del ciclo de vida |
| Worktree | "Sandbox de git" | Un checkout de git enlazado en una ruta aparte; desechable sin tocar el clon principal |
| TodoWrite | "Estado del plan" | Una lista tipada de ítems pending/in-progress/done que el modelo reescribe en cada turno |
| StreamableHTTP | "Transporte de MCP" | Revisión 2026 de MCP: conexión HTTP de larga duración con streaming bidireccional; sustituye a SSE |
| Token ceiling | "Presupuesto de contexto" | Tope por turno o por sesión de tokens de entrada+salida; dispara la compactación o la terminación |
| pass@1 | "Tasa de aprobación de un intento" | Fracción de tareas de SWE-bench resueltas en la primera ejecución, sin reintentos ni mirar el conjunto de tests |

## Lecturas adicionales

- [Documentación de Claude Code](https://docs.anthropic.com/en/docs/claude-code) — el harness de referencia de Anthropic
- [Changelog de Cursor 3](https://cursor.com/changelog) — notas de producto de Agent Tabs y Composer 2
- [mini-swe-agent](https://github.com/SWE-agent/mini-swe-agent) — baseline mínimo para comparar harnesses de SWE-bench
- [Live-SWE-agent](https://github.com/OpenAutoCoder/live-swe-agent) — 79.2% en SWE-bench Verified con Opus 4.5
- [OpenCode](https://opencode.ai) — harness abierto, 112k estrellas
- [Leaderboard de SWE-bench Pro](https://www.swebench.com) — la evaluación a la que apunta este proyecto final
- [Roadmap 2026 de Model Context Protocol](https://blog.modelcontextprotocol.io/posts/2026-mcp-roadmap/) — StreamableHTTP, metadatos de capacidades
- [Convenciones semánticas GenAI de OpenTelemetry](https://opentelemetry.io/docs/specs/semconv/gen-ai/) — esquema de spans para llamadas a herramientas y uso de tokens