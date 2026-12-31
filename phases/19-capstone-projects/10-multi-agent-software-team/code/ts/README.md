# Equipo de software multiagente (esqueleto TypeScript)

Esqueleto de TypeScript multiarchivo para el capstone del equipo de software
multiagente. Los agentes planificador, programador y revisor comparten un espacio
de trabajo y rotan a través de un coordinador. Un sustituto de worktree lanza
procesos hijos mediante execFile con una lista de denegación y el rechazo de
metacaracteres de shell.

## Estructura

- `src/index.ts` — ejecutor de la demostración.
- `src/agent.ts` — clase base `Agent` más `PlannerAgent`, `CoderAgent`, `ReviewerAgent`.
- `src/coordinator.ts` — bucle por turnos rotatorio y seguimiento de la rotación.
- `src/workspace.ts` — sistema de archivos compartido en memoria y registro de mensajes.
- `src/runtime.ts` — sustituto de worktree con `child_process.execFile` y lista de denegación.
- `src/types.ts` — tipos compartidos.
- `tests/*.test.ts` — pruebas al estilo `node --test` mediante `tsx`.

## Instalación

```bash
npm install
```

## Ejecución

```bash
npm start
```

## Verificación

```bash
npm run typecheck
npm test
```

## Referencias de la especificación

- Lección de origen: `phases/19-capstone-projects/10-multi-agent-software-team/docs/en.md`
- [MetaGPT](https://github.com/FoundationAgents/MetaGPT), framework multiagente basado en roles.
