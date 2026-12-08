---
id: context-engineering
title: Context Engineering and Agent Memory
code: CE
subtitle: Budget the window, order the context, page memory in and out, fuse memory stores and persist agent state.
hue: 280
sources: phases/11-llm-engineering/05-context-engineering, phases/14-agent-engineering/07-memory-virtual-context-memgpt, phases/14-agent-engineering/08-memory-blocks-sleep-time-compute, phases/14-agent-engineering/09-hybrid-memory-mem0, phases/14-agent-engineering/34-repo-memory-and-state, projects/memory-server
source_hash: de3d6fbb8902e981
---

## El budget de la ventana de contexto
type: architecture
from: phases/11-llm-engineering/05-context-engineering/docs/en.md

```arch
node | sys | 1,1 | System prompt | ~500 tokens, goes first
node | tools | 2,1 | Tool definitions | ~2K-8K tokens
node | ret | 3,1 | Retrieved context | ~2K-10K tokens
node | hist | 4,1 | Conversation history | ~2K-20K tokens
node | shots | 1,2 | Few-shot examples | ~1K-3K tokens
node | query | 2,2 | User query | ~100-500 tokens, goes last
node | gen | 3,2 | Generation budget | ~2K-8K tokens
node | win | 4,2 | Context window | 128K tokens | model
edge | sys | tools |
edge | tools | ret |
edge | ret | hist |
edge | shots | query |
edge | query | gen |
edge | gen | win | fits or truncates
```

## Números que importan
type: concepts
from: phases/11-llm-engineering/05-context-engineering/docs/en.md

- **Lost in the middle**: 85-90% de accuracy con el documento primero o último. 60-70% en la posición 10 de 20.
- **Zona baja**: las posiciones 40-70% del contexto pierden 10-20% de accuracy.
- **Curado gana a volcado**: un contexto de 10K tokens a menudo gana a un volcado de 100K tokens.
- **Costo de herramienta**: 50-200 tokens por herramienta. 50 herramientas a 150 tokens son 7,500 tokens.
- **Poda de herramientas**: recorta los tokens de herramientas en 60-80%.
- **Historial**: 50 turns a 200 tokens son 10,000 tokens.
- **Summary**: 100 tokens reemplazan 10 turns que tomaron 2,000 tokens.
- **Estimación de tokens**: conteo de palabras por 1.3 en `count_tokens`.

## Arma el contexto por query
type: flow
from: phases/11-llm-engineering/05-context-engineering/docs/en.md, phases/11-llm-engineering/05-context-engineering/code/main.py

1. **Classifier**: `classify_intent(query)` cuenta hits de keywords por intent. Sin hit da `["code"]`.
2. **Tool selector**: `select_tools(query, token_budget=2000)` conserva las herramientas cuya categoría matchea.
3. **Retriever**: `score_relevance(query, documents)` puntúa el solape de palabras. Los docs bajo `threshold` salen.
4. **Reorder**: `reorder_lost_in_middle(items, scores)` pone los mejores items primero y último.
5. **Historial**: `ConversationManager` summariza los 2 turns más viejos mientras el historial supere el tope.
6. **Budget**: `ContextBudget` trunca cada componente a su tope y al espacio restante.

## ContextEngine.assemble
type: annotated-code
lang: python
from: phases/11-llm-engineering/05-context-engineering/code/main.py, phases/11-llm-engineering/05-context-engineering/docs/en.md

```python
budget = ContextBudget(max_tokens=128000, generation_reserve=4000)
budget.allocate("system_prompt", self.system_prompt, max_tokens=1000)
tools, tool_tokens = select_tools(query, token_budget=2000)
budget.allocate("tools", tool_text, max_tokens=2000)
budget.allocate("retrieved_context", doc_text, max_tokens=3000)
budget.allocate("conversation_history", history_text, max_tokens=5000)
budget.allocate("user_query", query, max_tokens=500)  # query goes last
print(budget.report())  # tokens and percent per component
```

## Superficie de herramientas de memoria
type: command-table
from: phases/14-agent-engineering/07-memory-virtual-context-memgpt/docs/en.md, phases/14-agent-engineering/07-memory-virtual-context-memgpt/code/main.py, phases/14-agent-engineering/08-memory-blocks-sleep-time-compute/docs/en.md

| Comando | Qué hace |
|---|---|
| `core_memory_append(section, text)` | Escribe en una sección pineada del prompt |
| `core_memory_replace(section, old, new)` | Edita una sección pineada |
| `archival_memory_insert(text)` | Escribe al store externo searcheable |
| `archival_memory_search(query, top_k)` | Pide facts de vuelta al siguiente turn |
| `conversation_search(query)` | Escanea turns pasados, incluidos los expulsados |
| `block_append(label, text)` | Agrega texto a un memory block |
| `block_replace(label, old, new)` | Edita un memory block |
| `block_summarize(label)` | Condensa un block cerca de su límite |

## Diseños de memoria lado a lado
type: comparison
span: 2
from: phases/14-agent-engineering/07-memory-virtual-context-memgpt/docs/en.md, phases/14-agent-engineering/08-memory-blocks-sleep-time-compute/docs/en.md, phases/14-agent-engineering/09-hybrid-memory-mem0/docs/en.md, phases/14-agent-engineering/34-repo-memory-and-state/docs/en.md

| Factor | MemGPT dos tiers | Blocks de Letta | Mem0 híbrido | Repo memory |
|---|---|---|---|---|
| Stores | Contexto principal más archival | Core, recall, archival | Vector, KV, graph | Archivos JSON bajo un schema |
| Write | Llamada de memory tool | Block tools y reescrituras de sleep-time | `add(text, user_id, metadata)` a los tres | Valida, y luego write atómico |
| Read | `archival_memory_search` | Los core blocks quedan en el prompt | `search(query, user_id)` fusiona scores | Carga y valida |
| Facts obsoletos | Consolidación, invalidación | Un agente de sleep-time invalida | La arista vieja se marca inválida, no se borra | `schema_version` rehúsa archivos desconocidos |
| Riesgo principal | Memory rot, poisoning | Bloat de blocks, drift silencioso | Drift de embedding, explosión del graph | Writes parciales |
| Úsalo cuando | Los datos superan la ventana | Algunos facts deben quedar en el prompt | Las queries mezclan similitud, lookup, relaciones | El estado debe sobrevivir al chat |

## Tareas en código
type: task-table
from: phases/14-agent-engineering/08-memory-blocks-sleep-time-compute/code/main.py, phases/14-agent-engineering/09-hybrid-memory-mem0/code/main.py, phases/14-agent-engineering/34-repo-memory-and-state/code/main.py, phases/14-agent-engineering/34-repo-memory-and-state/docs/en.md

| Tarea | Código |
|---|---|
| Crea un block | `create(label, description, limit=300)` |
| Testea un block para summary | `block.near_limit()` |
| Consolida fuera del camino crítico | `sleep.run(contradictions=[...])` |
| Soft delete de un fact obsoleto | `self.archival.invalidate(record.rid)` |
| Escribe a los tres stores | `mem.add(text, user_id=..., kv_triples=...)` |
| Búsqueda fusionada y acotada | `mem.search(query, user_id=..., top_k=3)` |
| Persiste el estado con seguridad | `atomic_write(path, content)` |
| Rehúsa un write malo | `mgr.commit(state)` lanza `SchemaError` |

## Proyecto memory server
type: command-table
span: 2
from: projects/memory-server/README.md, projects/memory-server/solution/cli.ts

| Comando | Qué hace |
|---|---|
| `python3 scripts/project_test.py memory-server --init <dir>` | Crea tu workspace. Un starter nuevo falla |
| `python3 scripts/project_test.py memory-server --all --path <dir> --strict` | Califica las cuatro etapas |
| `node cli.ts --data-dir memory-data --put samples/memory.json` | Agrega la revisión 1 de `cache-policy` |
| `node cli.ts --data-dir memory-data --query "cache policy"` | Busca en el namespace `docs` |
| `node cli.ts --data-dir memory-data --put samples/memory-updated.json --revision 1` | Agrega la revisión 2. La revisión 0 de nuevo es un conflicto |
| `node cli.ts --data-dir memory-data --history cache-policy --html history.html` | Imprime todas las revisiones y escribe una tabla de comparación |
| `node cli.ts --data-dir memory-data --serve --port 8788` | Sirve REST y MCP. Fija MEMORY_TOKEN primero |

## Valores por defecto
type: defaults
from: phases/11-llm-engineering/05-context-engineering/code/main.py, phases/11-llm-engineering/05-context-engineering/docs/en.md, phases/14-agent-engineering/07-memory-virtual-context-memgpt/code/main.py, phases/14-agent-engineering/08-memory-blocks-sleep-time-compute/code/main.py, phases/14-agent-engineering/09-hybrid-memory-mem0/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `max_tokens` | 128000 | Menos `generation_reserve` 4000 |
| `max_history_tokens` | 5000 | Sumariza los turns viejos por encima de él |
| `token_budget` | 2000 | Tope para las definiciones de herramientas |
| `threshold` de relevancia | 0.05 | La versión de docs usa 0.1 |
| `max_messages` | 4 | Contexto principal de MemGPT. Los mensajes viejos van a `evicted` |
| `limit` del block | 300 | Caracteres. `near_limit` dispara en 0.8 |
| `w_relevance` | 0.6 | `w_importance` 0.2, `w_recency` 0.2 |
| `recency_halflife_s` | 86400.0 | La recency vale 0.5 por vida media |

## Solución de problemas
type: troubleshooting
from: phases/11-llm-engineering/05-context-engineering/docs/en.md, phases/14-agent-engineering/07-memory-virtual-context-memgpt/docs/en.md, phases/14-agent-engineering/08-memory-blocks-sleep-time-compute/docs/en.md, phases/14-agent-engineering/09-hybrid-memory-mem0/docs/en.md, phases/14-agent-engineering/34-repo-memory-and-state/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El modelo ignora un fact en el medio | Lost in the middle | Facts clave primero, query al final. Repite el punto clave al final |
| Las herramientas llenan la ventana | Cada herramienta enviada en cada llamada | Clasifica el intent y poda herramientas |
| El retrieval se ahoga en facts obsoletos | Memory rot | Consolida e invalida en un pase de sleep |
| El agente obedece una nota inyectada vieja | Memory poisoning | Trata la memoria recuperada como texto no confiable |
| El agente recuerda pero no puede citar | Pérdida de citación | Guarda session ID y turn ID con cada write |
| El block toca su tope | Bloat de block | Sumariza antes del write que cruza el tope |
| Un usuario ve facts de otro | Scopes mezclados | Elige un scope para cada write |
| La sesión resume con estado corrupto | Write no atómico | Archivo temporal, `fsync`, `os.replace` |

## Preguntas
type: qa
from: phases/11-llm-engineering/05-context-engineering/docs/en.md, phases/14-agent-engineering/07-memory-virtual-context-memgpt/docs/en.md, phases/14-agent-engineering/08-memory-blocks-sleep-time-compute/docs/en.md, phases/14-agent-engineering/09-hybrid-memory-mem0/docs/en.md, phases/14-agent-engineering/34-repo-memory-and-state/docs/en.md

- **¿Ventana más grande, sin memoria?** Los baselines de ventana 128k siguen perdiendo facts de largo horizonte que un agente de ventana 4k con memoria externa sí captura.
- **¿Por qué sleep-time compute?** Los turns primarios no esperan. El agente de sleep puede usar un modelo más fuerte y más lento.
- **¿Por qué tres stores?** Un solo store está mal para dos de las tres clases de query.
- **¿Cómo rankea la fusión?** Una suma ponderada de relevancia, importancia y recency. Los pesos cambian por producto.
- **¿Qué va en la repo memory?** Task id, archivos tocados, supuestos, blockers, próxima acción. No transcripciones crudas del chat.