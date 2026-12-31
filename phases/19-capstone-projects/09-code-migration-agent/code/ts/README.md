# Panel del agente de migración de código (esqueleto TypeScript)

Esqueleto de TypeScript multiarchivo para la capa de panel del capstone del
agente de migración de código. El agente (Python) se ejecuta en una sandbox; este
servidor muestra el progreso al operador.

## Estructura

- `src/index.ts` — punto de entrada; simula ticks y opcionalmente sirve HTTP.
- `src/server.ts` — rutas de Hono para `/`, `/dashboard`, `/migrations`, `/migrations/:id`.
- `src/migrations.ts` — máquina de estados por archivo y datos iniciales.
- `src/cost.ts` — recuento de turnos y control del presupuesto en dólares.
- `src/types.ts` — tipos compartidos.
- `tests/*.test.ts` — pruebas al estilo `node --test` mediante `tsx`.

## Instalación

```bash
npm install
```

## Ejecución

```bash
npm start         # offline: simulate 40 ticks and print rollup
npm run serve     # serve the HTML dashboard on PORT (default 8009)
```

## Verificación

```bash
npm run typecheck
npm test
```

## Referencias de la especificación

- Lección de origen: `phases/19-capstone-projects/09-code-migration-agent/docs/en.md`
- Recetas: [OpenRewrite](https://docs.openrewrite.org), libcst.
