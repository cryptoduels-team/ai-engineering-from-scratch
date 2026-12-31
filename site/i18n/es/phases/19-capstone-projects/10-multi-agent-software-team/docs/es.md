# Proyecto final 10 — Equipo de ingeniería de software multiagente

> La forma del equipo de ingeniería multiagente en 2026 ha convergido: un arquitecto planifica, N programadores trabajan en worktrees en paralelo, un revisor controla el paso y un tester verifica. La arquitectura de fábrica de SWE-AF, el prompting basado en roles de MetaGPT, el grafo de actores tipado de AutoGen 0.4, el Devin de Cognition y los Droids de Factory convergieron en ella de forma independiente. Los worktrees en paralelo convierten el tiempo de reloj en rendimiento. El estado compartido y los protocolos de traspaso se convierten en la superficie de fallo. El capstone consiste en construir el equipo, evaluar en SWE-bench Pro e informar qué traspasos fallan y con qué frecuencia.

**Tipo:** Proyecto final
**Lenguajes:** Python / TypeScript (agentes, esqueleto del tablero de tareas), Shell (scripts de worktree)
**Prerrequisitos:** Fase 11 (ingeniería de LLM), Fase 13 (herramientas), Fase 14 (agentes), Fase 15 (autonomía), Fase 16 (multiagente), Fase 17 (infraestructura)
**Fases ejercitadas:** P11 · P13 · P14 · P15 · P16 · P17
**Tiempo:** 40 horas

## Problema

Los harness de codificación de agente único tocan un techo en las tareas grandes. No porque algún agente individual sea débil, sino porque un contexto de 200k tokens no puede contener un plan de arquitectura más cuatro porciones paralelas del código base más los comentarios del revisor más la salida de los tests. Las fábricas multiagente dividen el problema: el arquitecto es dueño del plan, los programadores son dueños de la implementación en worktrees en paralelo, el revisor controla el paso y el tester verifica. La arquitectura de "fábrica" de SWE-AF, los roles de MetaGPT y el grafo de actores tipado de AutoGen — los tres enfoques describen la misma forma.

La superficie de fallo es el traspaso. El arquitecto planifica algo que los programadores no pueden implementar. Los programadores producen diffs en conflicto. El revisor aprueba una corrección alucinada. El tester corre una carrera contra un programador que todavía está escribiendo código. Construirás uno de estos equipos, lo ejecutarás sobre 50 issues de SWE-bench Pro, registrarás cada traspaso y publicarás el post-mortem.

## Concepto

Los roles son agentes tipados. **Arquitecto** (Claude Opus 4.7) lee el issue, escribe un plan y lo divide en subtareas con interfaces explícitas. **Programadores** (Claude Sonnet 4.7, N instancias en paralelo, cada una en un `git worktree` + sandbox de Daytona) implementan las subtareas de forma independiente. **Revisor** (GPT-5.4) lee el diff tras el merge y aprueba o solicita cambios concretos. **Tester** (Gemini 2.5 Pro) ejecuta la suite de tests en aislamiento y reporta pass/fail con artefactos.

La comunicación ocurre a través de un tablero de tareas compartido (respaldado en archivo o en Redis). Cada rol consume las tareas que tiene permitido manejar. Los traspasos son mensajes tipados según el protocolo A2A. Aspectos de coordinación: la resolución de conflictos de merge (rol de coordinador o merge automático de tres vías), la sincronización del estado compartido (el plan se congela una vez que los programadores empiezan; las replanificaciones son eventos separados) y el control de paso del revisor (el revisor no puede aprobar sus propios cambios ni los cambios que él propuso).

La amplificación de tokens es el coste oculto. Cada frontera de rol añade prompts de resumen y contexto de traspaso. Una ejecución de agente único de 40 turnos se convierte en 160 turnos en total repartidos entre cuatro roles. La rúbrica pondera específicamente la eficiencia de tokens frente a la línea base de agente único, porque la pregunta no es "¿funciona lo multiagente?" sino "¿gana por dólar?".

## Arquitectura

```
GitHub issue URL
      |
      v
Architect (Opus 4.7)
   lee el issue, produce un plan con subtasks + interfaces
      |
      v
Task board (file / Redis)
      |
   +-- subtask 1 ---+-- subtask 2 ---+-- subtask 3 ---+-- subtask 4 ---+
   v                v                v                v                v
Coder A          Coder B          Coder C          Coder D          (4 parallel)
 (Sonnet)         (Sonnet)         (Sonnet)         (Sonnet)
 worktree A       worktree B       worktree C       worktree D
 Daytona          Daytona          Daytona          Daytona
      |                |                |                |
      +--------+-------+-------+--------+
               v
           merge coordinator  (three-way merge + conflict resolution)
               |
               v
           Reviewer (GPT-5.4)
               |
               v
           Tester  (Gemini 2.5 Pro)  -> passes? -> open PR
                                     -> fails?  -> route back to coder
```

## Stack

- Orquestación: LangGraph con estado compartido + subgrafos por agente
- Mensajería: protocolo A2A (Google 2025) para mensajes tipados entre agentes
- Modelos: Opus 4.7 (arquitecto), Sonnet 4.7 (programadores), GPT-5.4 (revisor), Gemini 2.5 Pro (tester)
- Aislamiento de worktree: `git worktree add` por programador + sandbox de Daytona
- Coordinador de merge: merge de tres vías propio + resolución de conflictos mediada por LLM
- Eval: SWE-bench Pro (50 issues), escenarios de SWE-AF, HumanEval++ para tests unitarios
- Observabilidad: Langfuse con spans etiquetados por rol, contabilidad de tokens por agente
- Despliegue: K8s con cada rol como un Deployment separado + HPA sobre el backlog

```figure
ce-team-handoff
```

## Constrúyelo

1. **Tablero de tareas.** JSONL respaldado en archivo con mensajes tipados: `plan_request`, `subtask`, `diff_ready`, `review_needed`, `test_needed`, `approved`, `rejected`, `replan_needed`. Los agentes se suscriben a etiquetas.

2. **Arquitecto.** Lee el issue de GitHub, ejecuta Opus 4.7 con una plantilla de plan que exige interfaces de subtarea explícitas (archivos afectados, funciones públicas, impacto en los tests). Emite un único `plan_request` con un DAG de subtareas.

3. **Programadores.** N workers en paralelo; cada uno reclama una subtarea del tablero. Cada uno crea una rama `git worktree add` nueva junto con un sandbox de Daytona. Implementa la subtarea. Emite `diff_ready` con el parche + los deltas de tests.

4. **Coordinador de merge.** Al llegar all-coders-done, hace merge de tres vías de las N ramas en una rama de staging. Resolución de conflictos mediada por LLM solo cuando existe solapamiento a nivel de archivos.

5. **Revisor.** GPT-5.4 lee el diff tras el merge. No puede aprobar diffs escritos por él mismo. Emite `approved` (no-op) o `review_feedback` con peticiones de cambio concretas que se devuelven al programador correspondiente.

6. **Tester.** Gemini 2.5 Pro ejecuta la suite de tests en un sandbox limpio. Captura artefactos. Emite `test_passed` o `test_failed` con stacktraces. Los tests fallidos vuelven en bucle al programador dueño de la subtarea que falla.

7. **Contabilidad de traspasos.** Cada mensaje que cruza una frontera de rol obtiene un span en Langfuse con el tamaño del payload y el modelo utilizado. Calcular la amplificación de tokens por subtarea (coder_tokens + reviewer_tokens + tester_tokens + architect_share / coder_tokens).

8. **Eval.** Ejecutar sobre 50 issues de SWE-bench Pro. Comparar pass@1 y el $ por issue resuelto frente a una línea base de agente único (un Sonnet 4.7 en un solo worktree).

9. **Post-mortem.** Para cada issue fallido, identificar el traspaso que falló (plan demasiado vago, conflicto de merge, falsa aprobación del revisor, flake del tester). Producir un histograma de fallos de traspaso.

## Úsalo

```
$ team run --issue https://github.com/acme/widget/issues/842
[architect] plan: 4 subtasks (parser, cache, api, migration)
[board]     dispatched to 4 coders in parallel worktrees
[coder-A]   subtask parser  -> 42 lines, tests pass locally
[coder-B]   subtask cache   -> 88 lines, tests pass locally
[coder-C]   subtask api     -> 31 lines, tests pass locally
[coder-D]   subtask migration -> 19 lines, tests pass locally
[merge]     3-way merge: 0 conflicts
[reviewer]  comments on cache (thread pool sizing); routed to coder-B
[coder-B]   revision: 92 lines; submits
[reviewer]  approved
[tester]    all 412 tests pass
[pr]        opened #3382   4 coders, 1 revision, $4.90, 18m
```

## Entrégalo

`outputs/skill-multi-agent-team.md` es el entregable. Dada una URL de issue y un nivel de paralelismo, el equipo produce un PR listo para merge con la contabilidad de tokens por rol.

| Peso | Criterio | Cómo se mide |
|:-:|---|---|
| 25 | SWE-bench Pro pass@1 | Subconjunto equiparado de 50 issues, pass@1 |
| 20 | Aceleración en paralelo | Tiempo de reloj vs línea base de agente único |
| 20 | Calidad de revisión | Tasa de falsas aprobaciones en la prueba de bug inyectado |
| 20 | Eficiencia de tokens | Tokens totales por issue resuelto vs agente único |
| 15 | Ingeniería de coordinación | Resolución de conflictos de merge, histograma de fallos de traspaso |
| **100** | | |

## Ejercicios

1. Inyecta un bug obvio en un diff a mitad de la ejecución (un `return None` extra antes del cuerpo principal). Mide la tasa de falsas aprobaciones del revisor. Ajusta el prompt del revisor hasta que las falsas aprobaciones queden por debajo del 5%.

2. Reduce a dos programadores (arquitecto + dos programadores + revisor + tester, cada programador ejecuta dos subtareas secuencialmente). Compara el tiempo de reloj y la tasa de resolución.

3. Sustituye el coordinador de merge por una restricción de escritor único (las subtareas tocan conjuntos de archivos disjuntos). Mide la carga de planificación que recae sobre el arquitecto.

4. Cambia el revisor de GPT-5.4 a Claude Opus 4.7. Mide la tasa de falsas aprobaciones y el delta de coste en tokens.

5. Añade un quinto rol: documentador (Haiku 4.5). Tras la revisión, produce una entrada de changelog. Mide si la calidad de la documentación justifica el gasto extra de tokens.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|------------------------|
| Worktree en paralelo | "Rama aislada" | `git worktree add` que produce un working tree nuevo por programador |
| Tablero de tareas | "Bus de mensajes compartido" | Almacén en archivo o Redis de mensajes tipados a los que se suscriben los agentes |
| Traspaso | "Frontera de rol" | Cualquier mensaje que cruza del contexto de un rol al de otro |
| Amplificación de tokens | "Overhead multiagente" | Tokens totales entre roles / tokens de agente único para la misma tarea |
| Protocolo A2A | "Agente a agente" | La especificación de Google de 2025 para mensajes tipados entre agentes |
| Coordinador de merge | "Integrador" | Componente que ejecuta el merge de tres vías y media en los conflictos |
| Falsa aprobación | "Alucinación del revisor" | El revisor aprueba un diff con bugs conocidos |

## Lecturas complementarias

- [Arquitectura de fábrica de SWE-AF](https://github.com/Agent-Field/SWE-AF) — la fábrica multiagente de referencia de 2026
- [MetaGPT](https://github.com/FoundationAgents/MetaGPT) — framework multiagente basado en roles
- [AutoGen v0.4](https://github.com/microsoft/autogen) — framework de actores tipado de Microsoft
- [Cognition AI (Devin)](https://cognition.ai) — producto de referencia
- [Factory Droids](https://www.factory.ai) — producto de referencia alternativo
- [Protocolo A2A de Google](https://a2a-protocol.org/latest/) — especificación de mensajería entre agentes
- [Documentación de git worktree](https://git-scm.com/docs/git-worktree) — el sustrato de aislamiento
- [SWE-bench Pro](https://www.swebench.com) — el objetivo de evaluación