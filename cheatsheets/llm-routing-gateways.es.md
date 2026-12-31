---
id: llm-routing-gateways
title: LLM Routing and AI Gateways Compared
code: LR
subtitle: Elige una pasarela, define alias y respaldos, compara costos y reduce la latencia de las lecturas seguras.
hue: 28
sources: phases/13-tools-and-protocols/21-llm-routing-layer, phases/17-infrastructure-and-production/16-model-routing, phases/17-infrastructure-and-production/19-ai-gateways, projects/hedged-request-lab
source_hash: a1945e8a5b44ac60
---

## Comparación de pasarelas de IA
type: comparison
span: 2
from: phases/17-infrastructure-and-production/19-ai-gateways/docs/en.md, phases/13-tools-and-protocols/21-llm-routing-layer/docs/en.md, phases/17-infrastructure-and-production/19-ai-gateways/outputs/skill-gateway-picker.md

| Factor | LiteLLM | Portkey | Kong AI Gateway | Cloudflare / Vercel |
|---|---|---|---|---|
| Código | OSS MIT, Python | Apache 2.0 OSS desde marzo 2026 | Construido sobre Kong Gateway | Gestionado, sin operación |
| Sobrecarga | 5-15 ms | 20-40 ms | 3-8 ms | 1-3 ms en el edge |
| Escala | Límite de ~2000 RPS con 8 GB | Plano de control | 228% más rápido que Portkey | Ventaja de la ejecución local |
| Límite de tasa | Token-bucket | Por niveles | Ventana deslizante | Limitado |
| Salvaguardas | Opcionales | Preconfiguradas, ocultan datos personales | Preconfiguradas | Limitadas |
| Precio | $0 para OSS | $49/mes el nivel de producción | $100/modelo/mes, máx 5 en Plus | Solo gestionado |
| Uso ideal | Python, desarrollo, <500 RPS | Sectores regulados | Kong con >1000 RPS | JavaScript en nodos periféricos |

## Usa X cuando
type: concepts
from: phases/13-tools-and-protocols/21-llm-routing-layer/docs/en.md, phases/17-infrastructure-and-production/19-ai-gateways/docs/en.md, phases/17-infrastructure-and-production/19-ai-gateways/outputs/skill-gateway-picker.md, phases/13-tools-and-protocols/21-llm-routing-layer/outputs/skill-routing-config-designer.md

- **LiteLLM**: tienes un equipo SRE, quieres soberanía de datos y te mantienes bajo 500 RPS.
- **OpenRouter**: SaaS gestionado, 300+ proveedores, créditos. Quieres cero infraestructura.
- **Portkey**: buscas salvaguardas y controles de cumplimiento preconfigurados.
- **Kong AI Gateway**: ya utilizas Kong y necesitas más de 1000 RPS.
- **Cloudflare / Vercel**: sirves JavaScript en el edge y necesitas cero operación.
- **Autoalojamiento**: la residencia de datos lo fuerza. Salud y finanzas usan autoalojamiento por defecto.
- **Sin gateway**: un prototipo de un solo modelo. Las llamadas directas a la API son más simples.

## Patrones de enrutamiento
type: comparison
from: phases/17-infrastructure-and-production/16-model-routing/docs/en.md, phases/17-infrastructure-and-production/16-model-routing/code/main.py

| Factor | Pre-route | Cascade | Ensemble |
|---|---|---|---|
| Cómo | Clasificador por delante | Barato primero, escala | Barato y frontera en paralelo |
| Latencia | ~5-10ms agregados, el más rápido | ~1.2x mediana, ~2x escalado | Corridas paralelas |
| Calidad | Depende del clasificador | Mejor piso de calidad | La más alta |
| Costo | Barato solo para simples | Barato más frontera en escalación | El más caro |
| Úsalo cuando | El clasificador es preciso | Importa el piso de calidad | Solo A/B crítico |

## Recorrido de una solicitud en la pasarela
type: architecture
from: phases/17-infrastructure-and-production/19-ai-gateways/code/main.ts

```arch
node | client | 1,1 | Cliente | API key presentada | client
node | auth | 2,1 | AuthService | 401 invalid api key | process
node | limit | 3,1 | TokenBucketLimiter | 429 rate limit exceeded | process
node | fb | 3,2 | callWithFallback | cadena en orden | process
node | retry | 2,2 | callWithRetry | backoff en reintentables | process
node | prov | 1,2 | Proveedores | openai, anthropic, autoalojados | model
edge | client | auth | atiende
edge | auth | limit | inquilino
edge | limit | fb | permitido
edge | fb | retry | cada proveedor
edge | retry | prov | llama
```

## Recorrido de una solicitud: route()
type: flow
from: phases/13-tools-and-protocols/21-llm-routing-layer/code/main.py

1. **redact_pii**: patrones de SSN y tarjeta de 16 dígitos se vuelven `[REDACTED]`.
2. **route**: `ROUTES.get(alias, [alias])` da la cadena de respaldo.
3. **provider_call**: un modelo en `OUTAGE` lanza un 5xx simulado.
4. **route**: ante `RuntimeError` intenta el siguiente modelo de la cadena.
5. **Costo**: `prompt_tokens` por `in_rate` más `completion_tokens` por `out_rate`, sobre `1_000_000`.
6. **route**: cuando todos los modelos fallan, `error` es "all providers failed".

## Enrutamiento por alias en la pasarela
type: annotated-code
lang: python
from: phases/13-tools-and-protocols/21-llm-routing-layer/code/main.py

```python
ROUTES = {"smart": [...], "fast": [...]}  # del alias a las alternativas de respaldo
PRICES = {"openai/gpt-4o": (5.0, 15.0)}   # por 1M de tokens de entrada y salida
inv = route("smart", [{"role": "user", "content": "<prompt>"}])
inv.chosen_model                          # primer modelo que respondió
inv.attempts                              # modelos probados, en orden
inv.input_tokens, inv.output_tokens       # según el uso
inv.cost_usd                              # tokens por PRICES
inv.redacted                              # True si se detectaron datos personales
inv.error                                 # "all providers failed"
OUTAGE.add("openai/gpt-4o")               # simula una caída del proveedor principal
```

## Tareas en el código
type: task-table
from: phases/13-tools-and-protocols/21-llm-routing-layer/code/main.py, phases/17-infrastructure-and-production/16-model-routing/code/main.py, phases/17-infrastructure-and-production/16-model-routing/code/main.ts, phases/17-infrastructure-and-production/19-ai-gateways/code/main.py, phases/17-infrastructure-and-production/19-ai-gateways/code/main.ts, projects/hedged-request-lab/solution/main.go

| Tarea | Código |
|---|---|
| Ruta un alias | `route(alias, messages)` |
| Limpia PII antes del despacho | `redact_pii(text)` |
| Compara patrones de enrutamiento | `simulate("CASCADE", reqs)` |
| Elige un modelo por política | `router.pick(c.signals, c.policy)` |
| Simulador de respaldo del gateway | `simulate_fallback(gateway, n=1000, seed=7)` |
| Reintenta un proveedor | `callWithRetry(provider, prompt, cfg)` |
| Prueba proveedores en orden | `callWithFallback(chain, prompt, cfg)` |
| Haz hedge de una lectura segura | `Hedged(ctx, client, endpoints, delay)` |

## Ejecuta los laboratorios
type: command-table
span: 2
from: phases/13-tools-and-protocols/21-llm-routing-layer/code/main.py, projects/hedged-request-lab/README.md, projects/hedged-request-lab/solution/main.go

| Comando | Qué hace |
|---|---|
| `python code/main.py` | Gateway de enrutamiento: escenarios normal, caída, PII y todo caído |
| `python3 scripts/project_test.py hedged-request-lab --init <dir>` | Crea una carpeta de trabajo. La plantilla falla hasta que la completes |
| `python3 scripts/project_test.py hedged-request-lab --stage 1 --path <dir> --strict` | Califica una etapa |
| `python3 scripts/project_test.py hedged-request-lab --all --solution --strict` | Califica la solución de referencia |
| `go run . --samples 3 --delay-ms 10 --out /tmp/hedge-report.json` | En `solution`: línea base contra hedged en loopback |
| `go run . --primary <url> --secondary <url>` | Duplica solicitudes de lectura seguras entre dos servicios para reducir la latencia |
| `python3 scripts/project_test.py hedged-request-lab --all --path <dir> --strict --report <file>` | Escribe la evidencia de completitud |

## Valores por defecto y límites
type: defaults
from: phases/17-infrastructure-and-production/16-model-routing/code/main.ts, phases/17-infrastructure-and-production/19-ai-gateways/code/main.ts, projects/hedged-request-lab/README.md, projects/hedged-request-lab/solution/main.go

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `hardSetThreshold` | 0.88 | En o por encima, el router fija frontier |
| `maxAttempts` | 2 | Presupuesto de reintentos de la demo por proveedor |
| Cuota del plan gratuito | `capacity: 2` | `refillPerSec: 0.5`, la tercera llamada recibe 429 |
| `--delay-ms` | 10 | Retardo del hedge, permitido 0 a 1s |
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
| Tasa de escalación sobre 30% | El modelo barato recibe enrutamiento de más | Enruta menos tráfico al modelo barato |
| La calidad disminuye sin aviso | Deriva del modelo económico | Define umbrales por ruta y mide en producción |
| Una caída tira el alias | La cadena tiene un solo proveedor | Agrega un segundo dominio de fallo |
| Los respaldos en cascada suben el costo | Reintentos sin presupuesto | Cuenta los reintentos contra un presupuesto |
| Un error rápido gana el hedge | El ganador sin validar | Exige HTTP 200 y `value` no vacío |
| El cancel no muestra trabajo salvado | El servidor sigue trabajando | Lee los conteos de `fixtureWork` |

## Números y preguntas
type: qa
from: phases/17-infrastructure-and-production/19-ai-gateways/code/main.py, phases/17-infrastructure-and-production/16-model-routing/docs/en.md, phases/13-tools-and-protocols/21-llm-routing-layer/docs/en.md, phases/17-infrastructure-and-production/19-ai-gateways/outputs/skill-gateway-picker.md, phases/13-tools-and-protocols/21-llm-routing-layer/outputs/skill-routing-config-designer.md

- **¿Qué aporta el respaldo?** En el ejemplo, la disponibilidad pasa del 97% (3% de errores) al 99.94% con dos proveedores y al 99.997% con tres.
- **¿Cuánto ahorra el enrutamiento?** 20-60% a igualdad de calidad en casos de estudio.
- **¿Qué logra un reparto 70/30?** En el ejemplo, la factura baja ~65% sin reducir la calidad del producto.
- **¿Cuánto ahorra la caché semántica?** 30 a 60 por ciento en bucles de agente repetidos.
- **¿Cómo detectar la deriva?** Opiniones por ruta, evaluación de un 5% de las respuestas con un LLM, derivaciones y rechazos.
- **¿Qué alertas priorizar?** Frecuencia de uso del respaldo y después latencia P99 de la pasarela.