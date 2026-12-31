---
id: llm-cost-caching
title: LLM Cost, Caching and Batch APIs
code: LC
subtitle: Calcula el costo, reutiliza prefijos y resultados similares, agrupa tareas y limita el gasto con Python y Rust.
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
| Calcula el costo de una llamada | `calculate_cost(model, input_tokens, output_tokens, cached_input_tokens=0)` |
| Marca un bloque para la caché | `"cache_control": {"type": "ephemeral"}` |
| Conserva el bloque una hora | `"cache_control": {"type": "ephemeral", "ttl": "1h"}` |
| Lee aciertos de caché de Anthropic | `response.usage.cache_read_input_tokens` |
| Lee aciertos de caché de OpenAI | `resp.usage.prompt_tokens_details.cached_tokens` |
| Crea una caché de Gemini | `client.caches.create(model=<model>, config=...)` |
| Usa la caché de Gemini | `config=types.GenerateContentConfig(cached_content=cache.name)` |
| Enruta una consulta al modelo más barato | `route_model(query, tier="pro")` |

## Guarda en caché el prefijo estable
type: annotated-code
lang: python
from: phases/11-llm-engineering/15-prompt-caching/docs/en.md, phases/11-llm-engineering/11-caching-cost/docs/en.md

```python
SYSTEM = [{
    "type": "text",
    "text": RUBRIC,  # primero el texto estable
    "cache_control": {"type": "ephemeral"},  # TTL de 5 min
}]
response = client.messages.create(
    model="<model>", max_tokens=1024,
    system=SYSTEM,
    messages=[{"role": "user", "content": code}],  # al final el texto variable
)
response.usage.cache_creation_input_tokens  # se cobra a 1.25x
response.usage.cache_read_input_tokens  # se cobra a 0.1x
```

## Números que importan
type: concepts
from: phases/11-llm-engineering/15-prompt-caching/docs/en.md, phases/17-infrastructure-and-production/14-prompt-semantic-caching/docs/en.md, phases/17-infrastructure-and-production/15-batch-apis/docs/en.md, phases/17-infrastructure-and-production/27-finops-llms/docs/en.md, phases/11-llm-engineering/11-caching-cost/docs/en.md

- **Escritura de caché**: 1.25x base por 5 min de TTL. 2x base por 1 hora de TTL.
- **Lectura de caché**: $0.30/M contra $3.00/M fresco. Diez veces más barato.
- **Punto de equilibrio**: 1 escritura y 1 lectura cuestan 0.675x; 1 escritura y 10 lecturas, 0.205x.
- **Reutilización**: guarda en caché los bloques que leas 3 veces o más durante el TTL.
- **Lote**: 50% de descuento en entrada y salida. 24 h garantizado, 2 a 6 h típico.
- **Lote más caché**: cerca del 10% de la factura síncrona sin caché.
- **Enrutamiento de modelos**: ahorra 40 a 70% del costo de modelo.
- **Todas las palancas apiladas**: cerca del 5 al 10% de la línea base ingenua.

## Guardas de presupuesto, en orden
type: flow
from: phases/17-infrastructure-and-production/27-finops-llms/docs/en.md, phases/11-llm-engineering/11-caching-cost/docs/en.md, phases/11-llm-engineering/11-caching-cost/code/caching_cost.py

1. **Límite de tasa**: por inquilino a 2-3x el pico esperado. Devuelve 429 con `Retry-After`.
2. **Tope de gasto diario**: 1.5 a 3x el techo contratado. Aprieta la tasa y alerta.
3. **Disyuntor**: si el gasto supera en 4 desviaciones estándar la referencia del cliente, pausa el servicio y avisa al personal de guardia.
4. **70% del presupuesto**: `CostTracker` agrega una alerta de aviso.
5. **85% del presupuesto**: throttle. Enruta solo a modelos más baratos.
6. **95% del presupuesto**: detente. Responde solo desde la caché.

## Dos capas de caché
type: architecture
from: phases/17-infrastructure-and-production/14-prompt-semantic-caching/docs/en.md, phases/11-llm-engineering/11-caching-cost/docs/en.md

```arch
node | query | 1,1 | Consulta del usuario | | client
node | l1 | 2,1 | Caché semántica L1 | embedding, coseno 0.95+ | store
node | l2 | 3,1 | Caché de prefijos L2 | reutilización KV del proveedor | store
node | llm | 4,1 | Modelo | precio completo si falla | model
node | hit | 2,2 | Respuesta en caché | sin llamada al LLM |
node | track | 4,2 | Medidor de costo | tokens, costo, user_id | process
edge | query | l1 | embedding
edge | l1 | hit | acierto
edge | l1 | l2 | fallo
edge | l2 | llm | prefijo
edge | llm | track | uso
```

## Caché de prompts por proveedor
type: comparison
from: phases/11-llm-engineering/15-prompt-caching/docs/en.md

| Factor | Anthropic | OpenAI | Gemini |
|---|---|---|---|
| Estilo de API | Marcadores `cache_control` | Prefijo automático | API `CachedContent` |
| Precio de acierto | 90% de descuento en entrada | 50% de descuento en entrada | ~25% de lo normal |
| Costo de escritura | Recargo de 25% | Ninguno | Almacenamiento por token·hora |
| TTL por defecto | 5 min, opción 1 hora | Hasta 1 hora | Definido por el usuario, 1 hora |
| Prefijo mínimo | 1,024 tokens, 2,048 Haiku | 1,024 tokens | 4,096 Flash, 32,768 Pro |
| Úsalo cuando | Prompt estable de 10k+, muchos turnos | Serverless, sin infraestructura propia | Reutilización multidía de un corpus |

## Valores por defecto en el código
type: defaults
from: phases/11-llm-engineering/11-caching-cost/code/caching_cost.py, phases/17-infrastructure-and-production/27-finops-llms/code/main.py, phases/11-llm-engineering/15-prompt-caching/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `similarity_threshold` | 0.85 | `SemanticCache`. La demo usa 0.75 |
| `ttl_seconds` | 3600 | Cachés exacta y semántica |
| `max_size` | 1000 | `ExactCache`. Expulsa la entrada más vieja |
| `temperature` | 0.0 | Por encima de 0 se omite la caché exacta |
| `monthly_budget` | 1000.0 | Base de alertas de `CostTracker` |
| `spend_cap_multiplier` | 2.0 | Multiplica el monto del contrato por este valor para obtener el límite |
| `kill_z_score` | 4.0 | Suspende al cliente si se supera el umbral |
| TTL de Anthropic | 5 min | `"ttl": "1h"` para una hora |

## Envía un lote
type: annotated-code
lang: python
from: phases/11-llm-engineering/11-caching-cost/docs/en.md

```python
requests.append({
    "custom_id": f"request-{i}",  # vincula resultados con entradas
    "method": "POST", "url": "/v1/chat/completions",
    "body": {"model": "<model>", "messages": [{"role": "user", "content": query}]},
})
batch_file = client.files.create(file=open("batch_input.jsonl", "rb"), purpose="batch")
batch = client.batches.create(
    input_file_id=batch_file.id,
    endpoint="/v1/chat/completions",
    completion_window="24h",  # 50% de descuento, resultados en 24 horas
)
```

## Solución de problemas
type: troubleshooting
from: phases/17-infrastructure-and-production/14-prompt-semantic-caching/docs/en.md, phases/11-llm-engineering/15-prompt-caching/docs/en.md, phases/11-llm-engineering/11-caching-cost/docs/en.md, projects/token-counter-and-cost-meter/solution

| Síntoma | Causa | Arreglo |
|---|---|---|
| Solo ~7% de aciertos | Hora o ID de solicitud en el prefijo | Deja el texto dinámico para el final |
| N escrituras simultáneas | La primera aún no termina | Envía la solicitud 1 antes que las demás |
| `cache_read_input_tokens` sigue en 0 | Cambian las claves de caché | Revisa ambos campos de uso en CI |
| No se guarda el bloque | Menos de 1,024 tokens (2,048 en Haiku) | Amplía el bloque |
| OpenAI deja de registrar aciertos al desplegar | Cambió el orden de las herramientas o se añadió `user` | Serializa las herramientas en un orden fijo |
| `cached exceeds input` | Se sumaron dos veces los tokens en caché | Ya forman parte de la entrada |

## Ejecuta el código
type: command-table
span: 2
from: phases/11-llm-engineering/15-prompt-caching/code/main.py, projects/token-counter-and-cost-meter/README.md, projects/agent-budget-planner/README.md, projects/agent-budget-planner/solution/cli.py

| Comando | Qué hace |
|---|---|
| `python main.py` | Ejecuta el simulador de la lección en `code/` |
| `python3 scripts/project_test.py <project> --stage 1 --path <workspace>` | Califica una etapa |
| `python3 scripts/project_test.py <project> --all --solution --strict` | Califica la solución de referencia |
| `python3 <workspace>/usage.py <usage-file> --out usage-ledger.json` | Reconstruye el registro de consumo |
| `python3 cli.py samples/input.json --mode execute --output budget.json` | Ejecuta las tareas del planificador de presupuesto |

## Libros de proyectos
type: concepts
span: 2
from: projects/token-counter-and-cost-meter/solution, projects/token-counter-and-cost-meter/README.md, projects/agent-budget-planner/solution/main.py, projects/agent-budget-planner/solution/cli.py, projects/agent-budget-planner/README.md

- **Tarifas**: nanodólares enteros por token. Son datos de prueba, no precios reales.
- **estimate**: divide `text.chars().count()` entre `chars_per_token` y redondea hacia arriba. El divisor no puede ser 0.
- **cost**: cobra `usage.input - usage.cached` a la tarifa de entrada. Suma el costo de la caché y de la salida. Usa `checked_mul` en cada cálculo.
- **reserve**: `spent + sum(holds) + amount > limit` lanza `budget exceeded`.
- **settle**: si el costo real supera la reserva, devuelve `actual cost exceeds reservation`.
- **Estados**: `completed`, `rejected`, `needs_reconciliation`.
- **Ejemplo**: se solicitan 190 unidades con un límite de 100. Se aceptan dos tareas y se contabilizan 95 unidades.

## Preguntas y respuestas
type: qa
from: phases/11-llm-engineering/15-prompt-caching/docs/en.md, phases/11-llm-engineering/11-caching-cost/docs/en.md, phases/17-infrastructure-and-production/14-prompt-semantic-caching/docs/en.md, phases/17-infrastructure-and-production/15-batch-apis/docs/en.md, phases/17-infrastructure-and-production/27-finops-llms/docs/en.md

- **¿Caché de prompt o semántica?** Prompt: mismos tokens. Semántica: mismo significado.
- **¿Qué umbral semántico?** 0.92 a 0.95. En 0.85 aparecen respuestas incorrectas.
- **¿Qué métrica unitaria?** Costo por consulta resuelta, no $/M tokens.

## Consejos
type: tips
from: phases/17-infrastructure-and-production/27-finops-llms/docs/en.md, phases/11-llm-engineering/15-prompt-caching/docs/en.md

- Registra `user_id`, `task_id`, `route` y `tenant_id` en cada llamada.
- Separa los tokens del prompt, las herramientas, la memoria y la respuesta.
- Despliega solo si más del 80% de los tokens de entrada se leen de la caché.