---
id: llm-cost-caching
title: LLM Cost, Caching and Batch APIs
code: LC
subtitle: Price each call, cache prefixes and meanings, batch offline work and cap spend. Python and Rust from the lessons.
hue: 40
sources: phases/11-llm-engineering/11-caching-cost, phases/11-llm-engineering/15-prompt-caching, phases/17-infrastructure-and-production/14-prompt-semantic-caching, phases/17-infrastructure-and-production/15-batch-apis, phases/17-infrastructure-and-production/27-finops-llms, projects/token-counter-and-cost-meter, projects/agent-budget-planner
source_hash: 379e5b3c4af278f4
---

## Tareas
type: task-table
span: 2
from: phases/11-llm-engineering/11-caching-cost/docs/en.md, phases/11-llm-engineering/11-caching-cost/code/caching_cost.py, phases/11-llm-engineering/15-prompt-caching/docs/en.md

| Tarea | Código |
|---|---|
| Precifica una llamada | `calculate_cost(model, input_tokens, output_tokens, cached_input_tokens=0)` |
| Marca un bloque cacheable | `"cache_control": {"type": "ephemeral"}` |
| Conserva el bloque una hora | `"cache_control": {"type": "ephemeral", "ttl": "1h"}` |
| Lee hits de cache de Anthropic | `response.usage.cache_read_input_tokens` |
| Lee hits de cache de OpenAI | `resp.usage.prompt_tokens_details.cached_tokens` |
| Crea un cache de Gemini | `client.caches.create(model=<model>, config=...)` |
| Usa el cache de Gemini | `config=types.GenerateContentConfig(cached_content=cache.name)` |
| Ruta una query al modelo más barato | `route_model(query, tier="pro")` |

## Cachea el prefijo estable
type: annotated-code
lang: python
from: phases/11-llm-engineering/15-prompt-caching/docs/en.md, phases/11-llm-engineering/11-caching-cost/docs/en.md

```python
SYSTEM = [{
    "type": "text",
    "text": RUBRIC,  # stable text first
    "cache_control": {"type": "ephemeral"},  # 5 min TTL
}]
response = client.messages.create(
    model="<model>", max_tokens=1024,
    system=SYSTEM,
    messages=[{"role": "user", "content": code}],  # variable text last
)
response.usage.cache_creation_input_tokens  # paid at 1.25x
response.usage.cache_read_input_tokens  # paid at 0.1x
```

## Números que importan
type: concepts
from: phases/11-llm-engineering/15-prompt-caching/docs/en.md, phases/17-infrastructure-and-production/14-prompt-semantic-caching/docs/en.md, phases/17-infrastructure-and-production/15-batch-apis/docs/en.md, phases/17-infrastructure-and-production/27-finops-llms/docs/en.md, phases/11-llm-engineering/11-caching-cost/docs/en.md

- **Write de cache**: 1.25x base por 5 min de TTL. 2x base por 1 hora de TTL.
- **Read de cache**: $0.30/M contra $3.00/M fresco. Diez veces más barato.
- **Break-even**: 1 write y 1 read son 0.675x. 1 write y 10 reads son 0.205x.
- **Regla de reuso**: cachea un bloque que leas 3 veces o más dentro del TTL.
- **Batch**: 50% off en input y output. 24 h garantizado, 2 a 6 h típico.
- **Batch más cache**: cerca del 10% de la factura sync sin cache.
- **Model routing**: ahorra 40 a 70% del costo de modelo.
- **Todas las palancas apiladas**: cerca del 5 al 10% del baseline ingenuo.

## Guardas de presupuesto, en orden
type: flow
from: phases/17-infrastructure-and-production/27-finops-llms/docs/en.md, phases/11-llm-engineering/11-caching-cost/docs/en.md, phases/11-llm-engineering/11-caching-cost/code/caching_cost.py

1. **Rate limit**: por tenant a 2-3x el pico esperado. Devuelve 429 con `Retry-After`.
2. **Cap de gasto diario**: 1.5 a 3x el techo contratado. Aprieta el rate y alerta.
3. **Kill switch**: z-score de gasto sobre 4 contra el baseline del tenant. Auto-pausa y pagina al on-call.
4. **70% del presupuesto**: `CostTracker` agrega una alerta de warning.
5. **85% del presupuesto**: throttle. Ruta solo a modelos más baratos.
6. **95% del presupuesto**: para. Sirve solo respuestas cacheadas.

## Dos capas de cache
type: architecture
from: phases/17-infrastructure-and-production/14-prompt-semantic-caching/docs/en.md, phases/11-llm-engineering/11-caching-cost/docs/en.md

```arch
node | query | 1,1 | User query | | client
node | l1 | 2,1 | L1 semantic cache | embed, cosine 0.95+ | store
node | l2 | 3,1 | L2 prefix cache | provider KV reuse | store
node | llm | 4,1 | Model | full price on a miss | model
node | hit | 2,2 | Cached response | no LLM call |
node | track | 4,2 | Cost tracker | tokens, cost, user_id | process
edge | query | l1 | embed
edge | l1 | hit | hit
edge | l1 | l2 | miss
edge | l2 | llm | prefix
edge | llm | track | usage
```

## Prompt caching por provider
type: comparison
from: phases/11-llm-engineering/15-prompt-caching/docs/en.md

| Factor | Anthropic | OpenAI | Gemini |
|---|---|---|---|
| Estilo de API | Marcadores `cache_control` | Prefijo automático | API `CachedContent` |
| Precio de hit | 90% off en input | 50% off en input | ~25% del normal |
| Costo de write | Recargo de 25% | Ninguno | Almacenamiento por token·hora |
| TTL por defecto | 5 min, opción 1 hora | Hasta 1 hora | Definido por el usuario, 1 hora |
| Prefijo mínimo | 1,024 tokens, 2,048 Haiku | 1,024 tokens | 4,096 Flash, 32,768 Pro |
| Úsalo cuando | Prompt estable de 10k+, muchos turns | Serverless, sin infra custom | Reuso multi-día de un corpus |

## Valores por defecto en el código
type: defaults
from: phases/11-llm-engineering/11-caching-cost/code/caching_cost.py, phases/17-infrastructure-and-production/27-finops-llms/code/main.py, phases/11-llm-engineering/15-prompt-caching/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `similarity_threshold` | 0.85 | `SemanticCache`. La demo usa 0.75 |
| `ttl_seconds` | 3600 | Caches exacta y semántica |
| `max_size` | 1000 | `ExactCache`. Evicta la entrada más vieja |
| `temperature` | 0.0 | Sobre 0 la cache exacta se salta |
| `monthly_budget` | 1000.0 | Base de alertas de `CostTracker` |
| `spend_cap_multiplier` | 2.0 | El cap es el contrato por esto |
| `kill_z_score` | 4.0 | Pausa el tenant por encima |
| TTL de Anthropic | 5 min | `"ttl": "1h"` para una hora |

## Envía un batch
type: annotated-code
lang: python
from: phases/11-llm-engineering/11-caching-cost/docs/en.md

```python
requests.append({
    "custom_id": f"request-{i}",  # match results to inputs
    "method": "POST", "url": "/v1/chat/completions",
    "body": {"model": "<model>", "messages": [{"role": "user", "content": query}]},
})
batch_file = client.files.create(file=open("batch_input.jsonl", "rb"), purpose="batch")
batch = client.batches.create(
    input_file_id=batch_file.id,
    endpoint="/v1/chat/completions",
    completion_window="24h",  # 50% off, results in 24 hours
)
```

## Solución de problemas
type: troubleshooting
from: phases/17-infrastructure-and-production/14-prompt-semantic-caching/docs/en.md, phases/11-llm-engineering/15-prompt-caching/docs/en.md, phases/11-llm-engineering/11-caching-cost/docs/en.md, projects/token-counter-and-cost-meter/solution

| Síntoma | Causa | Arreglo |
|---|---|---|
| Hit rate cerca de 7% | Tiempo o ID de request en el prefijo | Pon el texto dinámico después de la frontera |
| Llamadas paralelas: N writes | Las llamadas ganan a la primera escritura | Envía la request 1 sola, luego el resto |
| `cache_read_input_tokens` queda en 0 | Las keys del cache tienen drift | Checa ambos campos de usage en CI |
| El bloque no cachea | Bajo 1,024 tokens (2,048 Haiku) | Haz el bloque cacheado más grande |
| Los hits de OpenAI paran al deploy | Reorden de tools o campo `user` nuevo | Serializa tools en un orden estable |
| `cached exceeds input` | Lo cached se contó como tokens extra | Cached es subconjunto de input |

## Corre el código
type: command-table
span: 2
from: phases/11-llm-engineering/15-prompt-caching/code/main.py, projects/token-counter-and-cost-meter/README.md, projects/agent-budget-planner/README.md, projects/agent-budget-planner/solution/cli.py

| Comando | Qué hace |
|---|---|
| `python main.py` | Corre el simulador de la lección en `code/` |
| `python3 scripts/project_test.py <project> --stage 1 --path <workspace>` | Califica una etapa |
| `python3 scripts/project_test.py <project> --all --solution --strict` | Califica la solución de referencia |
| `python3 <workspace>/usage.py <usage-file> --out usage-ledger.json` | Replayed del usage grabado a un ledger |
| `python3 cli.py samples/input.json --mode execute --output budget.json` | Corre jobs del budget planner |

## Ledgers de proyectos
type: concepts
span: 2
from: projects/token-counter-and-cost-meter/solution, projects/token-counter-and-cost-meter/README.md, projects/agent-budget-planner/solution/main.py, projects/agent-budget-planner/solution/cli.py, projects/agent-budget-planner/README.md

- **Rates**: nano-dólares enteros por token. Inputs de fixture, no precios de providers.
- **estimate**: `text.chars().count()` sobre `chars_per_token`, redondeado hacia arriba. Ratio 0 es un error.
- **cost**: `usage.input - usage.cached` al rate de input, más cached y output. Cada uno usa `checked_mul`.
- **reserve**: `spent + sum(holds) + amount > limit` lanza `budget exceeded`.
- **settle**: el actual por encima del hold lanza `actual cost exceeds reservation`.
- **Estados**: `completed`, `rejected`, `needs_reconciliation`.
- **Corrida de ejemplo**: 190 unidades contra un límite de 100 unidades. Dos jobs pasan. Se asientan 95 unidades.

## Preguntas y respuestas
type: qa
from: phases/11-llm-engineering/15-prompt-caching/docs/en.md, phases/11-llm-engineering/11-caching-cost/docs/en.md, phases/17-infrastructure-and-production/14-prompt-semantic-caching/docs/en.md, phases/17-infrastructure-and-production/15-batch-apis/docs/en.md, phases/17-infrastructure-and-production/27-finops-llms/docs/en.md

- **¿Cache de prompt o semántica?** Prompt: mismos tokens. Semántica: mismo significado.
- **¿Qué umbral semántico?** 0.92 a 0.95. En 0.85 aparecen respuestas incorrectas.
- **¿Qué métrica unitaria?** Costo por query resuelta, no $/M tokens.

## Consejos
type: tips
from: phases/17-infrastructure-and-production/27-finops-llms/docs/en.md, phases/11-llm-engineering/15-prompt-caching/docs/en.md

- Estampilla `user_id`, `task_id`, `route` y `tenant_id` en cada llamada.
- Separa tokens: prompt, tool, memoria, respuesta.
- Gatea deploys con fracción de read sobre 80%.