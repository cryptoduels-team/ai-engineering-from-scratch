# Capstone 19/01 — Agente de programación nativo de terminal (TypeScript)

Arnés de TypeScript multiarchivo para el bucle planificar-actuar-observar
descrito en `../docs/en.md`. Sin conexión, determinista, sin llamadas de red.

## Estructura

```text
src/
  index.ts     entry point; runs a scripted demo and the eval, then exits 0
  repl.ts      interactive command parser (run / eval / help / quit)
  harness.ts   the plan-act-observe loop, wired through the hook bus
  hooks.ts     eight-event hook bus plus a destructive-command guard
  model.ts     scripted offline LLM that drives the demo
  tools.ts     read_file + run_shell with zod-validated args
  plan.ts     PlanState (todo rewrite) + Budget (turn / token / dollar ceilings)
  eval.ts      tiny pass/fail counter across three offline tasks
  types.ts     shared shape definitions
tests/
  harness.test.ts
  tools.test.ts
```

## Ejecución

```bash
npm install
npm start                # runs the scripted demo + offline eval, exits 0
npm start -- --repl      # opens the interactive harness REPL
npm test                 # node --test runner via tsx
npm run typecheck        # tsc --noEmit
```

La ruta no interactiva de `npm start` comprueba que la evaluación informa
`passed=3 failed=0` y que la ejecución programada converge a un plan con todas
las tareas hechas. Cualquier desviación hace fallar la ejecución.
