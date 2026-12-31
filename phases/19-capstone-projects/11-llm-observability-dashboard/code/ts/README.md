# Panel de observabilidad de LLM (esqueleto TypeScript)

Esqueleto de TypeScript multiarchivo para el capstone del panel de observabilidad
de LLM. Un servidor Hono acepta spans GenAI de OpenTelemetry, los guarda en un
buffer circular de 10k y dibuja la latencia p50/p95/p99 y el coste por modelo.

## Estructura

- `src/index.ts` — punto de entrada; siembra spans sintéticos y opcionalmente sirve HTTP.
- `src/server.ts` — rutas de Hono para `/trace`, `/`, `/dashboard`, `/dashboard.json`, `/healthz`.
- `src/spans.ts` — `RingBuffer` y `ObservabilityStore` (10k spans por defecto).
- `src/rollup.ts` — `percentile` y `rollUpByModel`.
- `src/pricing.ts` — precios por modelo de 2026 y ayudantes de coste.
- `src/types.ts` — tipos compartidos.
- `tests/*.test.ts` — pruebas al estilo `node --test` mediante `tsx`.

## Instalación

```bash
npm install
```

## Ejecución

```bash
npm start         # seeds 1200 synthetic spans and prints the rollup
npm run serve     # also serves the HTTP ingest + dashboard on PORT (default 8011)
```

## Verificación

```bash
npm run typecheck
npm test
```

## Referencias de la especificación

- Lección de origen: `phases/19-capstone-projects/11-llm-observability-dashboard/docs/en.md`
- [Convenciones semánticas GenAI de OpenTelemetry](https://opentelemetry.io/docs/specs/semconv/gen-ai/)
