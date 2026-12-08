---
id: llm-routing-gateways
title: LLM Routing and AI Gateways Compared
code: LR
subtitle: Pick a gateway, set aliases and fallback chains, route cheap or frontier, and hedge slow safe reads.
hue: 28
sources: phases/13-tools-and-protocols/21-llm-routing-layer, phases/17-infrastructure-and-production/16-model-routing, phases/17-infrastructure-and-production/19-ai-gateways, projects/hedged-request-lab
source_hash: a1945e8a5b44ac60
---

## AI gateways, lado a lado
type: comparison
span: 2
from: phases/17-infrastructure-and-production/19-ai-gateways/docs/en.md, phases/13-tools-and-protocols/21-llm-routing-layer/docs/en.md, phases/17-infrastructure-and-production/19-ai-gateways/outputs/skill-gateway-picker.md

| Factor | LiteLLM | Portkey | Kong AI Gateway | Cloudflare / Vercel |
|---|---|---|---|---|
| Código | OSS MIT, Python | Apache 2.0 OSS desde marzo 2026 | Construido sobre Kong Gateway | Managed, zero-ops |
| Overhead | 5-15 ms | 20-40 ms | 3-8 ms | 1-3 ms en el edge |
| Escala | Se rompe a ~2000 RPS, 8 GB | Control plane | 228% más rápido que Portkey | Ventaja del edge |
| Rate limit | Token-bucket | Por tiers | Sliding-window | Limitado |
| Guardrails | Opcionales | Guardrails opinionados, redacción de PII | Guardrails opinionados | Limitados |
| Precio | $0 para OSS | $49/mo el tier de producción | $100/modelo/mes, máx 5 en Plus | Solo managed |
| Mejor ajuste | Python, <500 RPS, dev | Industrias reguladas | Ya usas Kong, >1000 RPS | Apps JavaScript en el edge |

## Usa X cuando
type: concepts
from: phases/13-tools-and-protocols/21-llm-routing-layer/docs/en.md, phases/17-infrastructure-and-production/19-ai-gateways/docs/en.md, phases/17-infrastructure-and-production/19-ai-gateways/outputs/skill-gateway-picker.md, phases/13-tools-and-protocols/21-llm-routing-layer/outputs/skill-routing-config-designer.md

- **LiteLLM**: tienes un equipo SRE, quieres soberanía de datos y te mantienes bajo 500 RPS.
- **OpenRouter**: SaaS managed, 300+ providers, créditos. Quieres cero infra.
- **Portkey**: necesitas guardrails y compliance listos para usar.
- **Kong AI Gateway**: ya corres Kong y necesitas más de 1000 RPS.
- **Cloudflare / Vercel**: sirves JavaScript en el edge y necesitas zero ops.
- **Self-host**: la residencia de datos lo fuerza. Salud y finanzas usan self-host por defecto.
- **Sin gateway**: un prototipo de un solo modelo. Las llamadas directas a la API son más simples.

## Patrones de routing
type: comparison
from: phases/17-infrastructure-and-production/16-model-routing/docs/en.md, phases/17-infrastructure-and-production/16-model-routing/code/main.py

| Factor | Pre-route | Cascade | Ensemble |
|---|---|---|---|
| Cómo | Clasificador por delante | Barato primero, escala | Barato y frontier en paralelo |
| Latencia | ~5-10ms agregados, el más rápido | ~1.2x mediana, ~2x escalado | Corridas paralelas |
| Calidad | Depende del clasificador | Mejor piso de calidad | La más alta |
| Costo | Barato solo para simples | Barato más frontier en escalación | El más caro |
| Úsalo cuando | El clasificador es preciso | Importa el piso de calidad | Solo A/B crítico |

## Ruta de request del gateway
type: architecture
from: phases/17-infrastructure-and-production/19-ai-gateways/code/main.ts

```arch
node | client | 1,1 | Client | presented API key | client
node | auth | 2,1 | AuthService | 401 invalid api key | process
node | limit | 3,1 | TokenBucketLimiter | 429 rate limit exceeded | process
node | fb | 3,2 | callWithFallback | chain in order | process
node | retry | 2,2 | callWithRetry | backoff on retryable | process
node | prov | 1,2 | Providers | openai, anthropic, self-hosted | model
edge | client | auth | handle
edge | auth | limit | tenant
edge | limit | fb | allowed
edge | fb | retry | each provider
edge | retry | prov | call
```

## Una request: route()
type: flow
from: phases/13-tools-and-protocols/21-llm-routing-layer/code/main.py

1. **redact_pii**: patrones de SSN y tarjeta de 16 dígitos se vuelven `[REDACTED]`.
2. **route**: `ROUTES.get(alias, [alias])` da la cadena de fallback.
3. **provider_call**: un modelo en `OUTAGE` lanza un 5xx simulado.
4. **route**: ante `RuntimeError` intenta el siguiente modelo de la cadena.
5. **Costo**: `prompt_tokens` por `in_rate` más `completion_tokens` por `out_rate`, sobre `1_000_000`.
6. **route**: cuando todos los modelos fallan, `error` es "all providers failed".

## Gateway de routing por alias en el código
type: annotated-code
lang: python
from: phases/13-tools-and-protocols/21-llm-routing-layer/code/main.py

```python
ROUTES = {"smart": [...], "fast": [...]}  # alias to fallback chain
PRICES = {"openai/gpt-4o": (5.0, 15.0)}   # per 1M tokens, in and out
inv = route("smart", [{"role": "user", "content": "<prompt>"}])
inv.chosen_model                          # first model that answered
inv.attempts                              # every model tried, in order
inv.input_tokens, inv.output_tokens       # from usage
inv.cost_usd                              # tokens times PRICES
inv.redacted                              # True when PII matched
inv.error                                 # "all providers failed"
OUTAGE.add("openai/gpt-4o")               # simulate a primary outage
```

## Tareas en el código
type: task-table
from: phases/13-tools-and-protocols/21-llm-routing-layer/code/main.py, phases/17-infrastructure-and-production/16-model-routing/code/main.py, phases/17-infrastructure-and-production/16-model-routing/code/main.ts, phases/17-infrastructure-and-production/19-ai-gateways/code/main.py, phases/17-infrastructure-and-production/19-ai-gateways/code/main.ts, projects/hedged-request-lab/solution/main.go

| Tarea | Código |
|---|---|
| Ruta un alias | `route(alias, messages)` |
| Limpia PII antes del dispatch | `redact_pii(text)` |
| Compara patrones de routing | `simulate("CASCADE", reqs)` |
| Elige un modelo por política | `router.pick(c.signals, c.policy)` |
| Simulador de fallback del gateway | `simulate_fallback(gateway, n=1000, seed=7)` |
| Reintenta un provider | `callWithRetry(provider, prompt, cfg)` |
| Prueba providers en orden | `callWithFallback(chain, prompt, cfg)` |
| Haz hedge de una lectura segura | `Hedged(ctx, client, endpoints, delay)` |

## Corre los labs
type: command-table
span: 2
from: phases/13-tools-and-protocols/21-llm-routing-layer/code/main.py, projects/hedged-request-lab/README.md, projects/hedged-request-lab/solution/main.go

| Comando | Qué hace |
|---|---|
| `python code/main.py` | Gateway de routing: escenarios normal, outage, PII y todo-caído |
| `python3 scripts/project_test.py hedged-request-lab --init <dir>` | Crea una carpeta de trabajo. El starter falla hasta que lo implementes |
| `python3 scripts/project_test.py hedged-request-lab --stage 1 --path <dir> --strict` | Califica una etapa |
| `python3 scripts/project_test.py hedged-request-lab --all --solution --strict` | Califica la solución de referencia |
| `go run . --samples 3 --delay-ms 10 --out /tmp/hedge-report.json` | En `solution`: baseline contra hedged en loopback |
| `go run . --primary <url> --secondary <url>` | Haz hedge de tus dos endpoints de lectura segura |
| `python3 scripts/project_test.py hedged-request-lab --all --path <dir> --strict --report <file>` | Escribe la evidencia de completitud |

## Valores por defecto y límites
type: defaults
from: phases/17-infrastructure-and-production/16-model-routing/code/main.ts, phases/17-infrastructure-and-production/19-ai-gateways/code/main.ts, projects/hedged-request-lab/README.md, projects/hedged-request-lab/solution/main.go

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `hardSetThreshold` | 0.88 | En o por encima, el router fija frontier |
| `maxAttempts` | 2 | Presupuesto de retry de la demo por provider |
| Bucket del free tier | `capacity: 2` | `refillPerSec: 0.5`, la tercera llamada recibe 429 |
| `--delay-ms` | 10 | Delay del hedge, permitido 0 a 1s |
| `--samples` | 3 | Muestras por política, 1 a 100 |
| `--out` | `/tmp/aiefs-hedge-report.json` | Archivo de receipt |
| Intentos GET | 2 | Body 64KiB, techo de dos segundos, 100ms de gracia |

## Solución de problemas
type: troubleshooting
from: phases/17-infrastructure-and-production/19-ai-gateways/docs/en.md, phases/17-infrastructure-and-production/19-ai-gateways/outputs/skill-gateway-picker.md, phases/17-infrastructure-and-production/16-model-routing/docs/en.md, phases/13-tools-and-protocols/21-llm-routing-layer/outputs/skill-routing-config-designer.md, projects/hedged-request-lab/README.md, projects/hedged-request-lab/project.json, projects/hedged-request-lab/solution/main.go

| Síntoma | Causa | Arreglo |
|---|---|---|
| Fallos en cascada cerca de 2000 RPS | LiteLLM en su techo | Migra a Kong primero |
| TTFT P99 sobre un SLA de 100 ms | Portkey agrega 20-40 ms | Usa Kong o Cloudflare |
| Tasa de escalación sobre 30% | El modelo barato recibe routing de más | Ruta menos tráfico al modelo barato |
| La calidad cae sin alarma | Drift del modelo barato | Gatea rutas con métricas de calidad online |
| Un outage tira el alias | La cadena tiene un solo provider | Agrega un segundo dominio de fallo |
| Los fallbacks en cascada suben el costo | Retries sin presupuesto | Cuenta los retries contra un presupuesto |
| Un error rápido gana el hedge | El ganador sin validar | Exige HTTP 200 y `value` no vacío |
| El cancel no muestra trabajo salvado | El servidor sigue trabajando | Lee los conteos de `fixtureWork` |

## Números y preguntas
type: qa
from: phases/17-infrastructure-and-production/19-ai-gateways/code/main.py, phases/17-infrastructure-and-production/16-model-routing/docs/en.md, phases/13-tools-and-protocols/21-llm-routing-layer/docs/en.md, phases/17-infrastructure-and-production/19-ai-gateways/outputs/skill-gateway-picker.md, phases/13-tools-and-protocols/21-llm-routing-layer/outputs/skill-routing-config-designer.md

- **¿Qué compra el fallback?** Un provider al 3% de error da 97%. Dos dan 99.94%. Tres dan 99.997%.
- **¿Cuánto ahorra el routing?** 20-60% a iso-calidad en casos de estudio.
- **¿Qué hace un split 70/30?** La factura baja ~65% a la misma calidad de producto.
- **¿Cuánto ahorra la cache semántica?** 30 a 60 percent en loops de agente repetidos.
- **¿Qué gates online atrapan drift?** Thumbs por ruta, LLM-judge en una muestra del 5%, tasa de escalación y de rechazo.
- **¿Sobre qué métrica alertar primero?** Tasa de uso de fallback, luego latencia P99 del gateway.