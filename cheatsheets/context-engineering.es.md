---
id: context-engineering
title: Context Engineering and Agent Memory
code: CE
subtitle: Distribuye la ventana de contexto, pagina y combina memorias y conserva el estado del agente.
hue: 280
sources: phases/11-llm-engineering/05-context-engineering, phases/14-agent-engineering/07-memory-virtual-context-memgpt, phases/14-agent-engineering/08-memory-blocks-sleep-time-compute, phases/14-agent-engineering/09-hybrid-memory-mem0, phases/14-agent-engineering/34-repo-memory-and-state, projects/memory-server
source_hash: de3d6fbb8902e981
---

## Presupuesto de la ventana de contexto
type: architecture
from: phases/11-llm-engineering/05-context-engineering/docs/en.md

```arch
node | sys | 1,1 | Prompt del sistema | ~500 tokens
node | tools | 2,1 | Def. de herramientas | ~2K-8K
node | ret | 3,1 | Contexto recuperado | ~2K-10K
node | hist | 4,1 | Historial del chat | ~2K-20K
node | shots | 1,2 | Ejemplos few-shot | ~1K-3K
node | query | 2,2 | Consulta del usuario | ~100-500, último
node | gen | 3,2 | Presupuesto de salida | ~2K-8K
node | win | 4,2 | Ventana de contexto | 128K | model
edge | sys | tools |
edge | tools | ret |
edge | ret | hist |
edge | shots | query |
edge | query | gen |
edge | gen | win | cabe o trunca
```

## Números que importan
type: concepts
from: phases/11-llm-engineering/05-context-engineering/docs/en.md

- **Perdido en el medio**: 85-90% de exactitud con el documento primero o último. 60-70% en la posición 10 de 20.
- **Zona baja**: las posiciones 40-70% del contexto pierden 10-20% de exactitud.
- **El curado gana al volcado**: un contexto de 10K tokens a menudo gana a un volcado de 100K tokens.
- **Costo de herramienta**: 50-200 tokens por herramienta. 50 herramientas a 150 tokens son 7,500 tokens.
- **Poda de herramientas**: recorta los tokens de herramientas en 60-80%.
- **Historial**: 50 turnos a 200 tokens son 10,000 tokens.
- **Resumen**: 100 tokens reemplazan 10 turnos que tomaron 2,000 tokens.
- **Estimación de tokens**: conteo de palabras por 1.3 en `count_tokens`.

## Arma el contexto por consulta
type: flow
from: phases/11-llm-engineering/05-context-engineering/docs/en.md, phases/11-llm-engineering/05-context-engineering/code/main.py

1. **Clasificador**: `classify_intent(query)` cuenta hits de palabras clave por intención. Sin hit da `["code"]`.
2. **Selector de herramientas**: `select_tools(query, token_budget=2000)` conserva las herramientas cuya categoría coincide.
3. **Recuperador**: `score_relevance(query, documents)` puntúa el solape de palabras. Los documentos bajo `threshold` salen.
4. **Reordena**: `reorder_lost_in_middle(items, scores)` pone los mejores elementos primero y último.
5. **Historial**: `ConversationManager` resume los 2 turnos más viejos mientras el historial supere el tope.
6. **Presupuesto**: `ContextBudget` trunca cada componente a su tope y al espacio restante.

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
budget.allocate("user_query", query, max_tokens=500)  # la consulta va al final
print(budget.report())  # tokens y porcentaje por componente
```

## Superficie de herramientas de memoria
type: command-table
from: phases/14-agent-engineering/07-memory-virtual-context-memgpt/docs/en.md, phases/14-agent-engineering/07-memory-virtual-context-memgpt/code/main.py, phases/14-agent-engineering/08-memory-blocks-sleep-time-compute/docs/en.md

| Comando | Qué hace |
|---|---|
| `core_memory_append(section, text)` | Escribe en una sección fijada del prompt |
| `core_memory_replace(section, old, new)` | Edita una sección fijada |
| `archival_memory_insert(text)` | Escribe al almacén externo consultable |
| `archival_memory_search(query, top_k)` | Pide hechos de vuelta al siguiente turno |
| `conversation_search(query)` | Escanea turnos pasados, incluidos los expulsados |
| `block_append(label, text)` | Agrega texto a un bloque de memoria |
| `block_replace(label, old, new)` | Edita un bloque de memoria |
| `block_summarize(label)` | Condensa un bloque cerca de su límite |

## Diseños de memoria lado a lado
type: comparison
span: 2
from: phases/14-agent-engineering/07-memory-virtual-context-memgpt/docs/en.md, phases/14-agent-engineering/08-memory-blocks-sleep-time-compute/docs/en.md, phases/14-agent-engineering/09-hybrid-memory-mem0/docs/en.md, phases/14-agent-engineering/34-repo-memory-and-state/docs/en.md

| Factor | MemGPT de dos niveles | Bloques de Letta | Mem0 híbrido | Memoria de repo |
|---|---|---|---|---|
| Almacenes | Contexto principal más archivístico | Núcleo, recuerdo, archivístico | Vector, KV, grafo | Archivos JSON bajo un esquema |
| Escritura | Llamada de herramienta de memoria | Herramientas de bloque y reescrituras de sleep-time | `add(text, user_id, metadata)` a los tres | Valida, y luego escritura atómica |
| Lectura | `archival_memory_search` | Los bloques núcleo quedan en el prompt | `search(query, user_id)` fusiona puntajes | Carga y valida |
| Hechos obsoletos | Consolidación, invalidación | Un agente de sleep-time invalida | La arista vieja se marca inválida, no se borra | `schema_version` rechaza archivos desconocidos |
| Riesgo principal | Memoria rota, envenenamiento | Hinchazón de bloques, deriva silenciosa | Deriva de embeddings, explosión del grafo | Escrituras parciales |
| Úsalo cuando | Los datos superan la ventana | Algunos hechos deben quedar en el prompt | Las consultas mezclan similitud, búsqueda, relaciones | El estado debe sobrevivir al chat |

## Tareas en código
type: task-table
from: phases/14-agent-engineering/08-memory-blocks-sleep-time-compute/code/main.py, phases/14-agent-engineering/09-hybrid-memory-mem0/code/main.py, phases/14-agent-engineering/34-repo-memory-and-state/code/main.py, phases/14-agent-engineering/34-repo-memory-and-state/docs/en.md

| Tarea | Código |
|---|---|
| Crea un bloque | `create(label, description, limit=300)` |
| Prueba un bloque para resumen | `block.near_limit()` |
| Consolida fuera del camino crítico | `sleep.run(contradictions=[...])` |
| Borrado suave de un hecho obsoleto | `self.archival.invalidate(record.rid)` |
| Escribe a los tres almacenes | `mem.add(text, user_id=..., kv_triples=...)` |
| Búsqueda fusionada y acotada | `mem.search(query, user_id=..., top_k=3)` |
| Persiste el estado con seguridad | `atomic_write(path, content)` |
| Rechaza una escritura mala | `mgr.commit(state)` lanza `SchemaError` |

## Proyecto servidor de memoria
type: command-table
span: 2
from: projects/memory-server/README.md, projects/memory-server/solution/cli.ts

| Comando | Qué hace |
|---|---|
| `python3 scripts/project_test.py memory-server --init <dir>` | Crea tu espacio de trabajo. Un starter nuevo falla |
| `python3 scripts/project_test.py memory-server --all --path <dir> --strict` | Califica las cuatro etapas |
| `node cli.ts --data-dir memory-data --put samples/memory.json` | Agrega la revisión 1 de `cache-policy` |
| `node cli.ts --data-dir memory-data --query "cache policy"` | Busca en el espacio de nombres `docs` |
| `node cli.ts --data-dir memory-data --put samples/memory-updated.json --revision 1` | Agrega la revisión 2. La revisión 0 de nuevo es un conflicto |
| `node cli.ts --data-dir memory-data --history cache-policy --html history.html` | Imprime todas las revisiones y escribe una tabla de comparación |
| `node cli.ts --data-dir memory-data --serve --port 8788` | Sirve REST y MCP. Fija MEMORY_TOKEN primero |

## Valores por defecto
type: defaults
from: phases/11-llm-engineering/05-context-engineering/code/main.py, phases/11-llm-engineering/05-context-engineering/docs/en.md, phases/14-agent-engineering/07-memory-virtual-context-memgpt/code/main.py, phases/14-agent-engineering/08-memory-blocks-sleep-time-compute/code/main.py, phases/14-agent-engineering/09-hybrid-memory-mem0/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `max_tokens` | 128000 | Menos `generation_reserve` 4000 |
| `max_history_tokens` | 5000 | Resume los turnos viejos por encima de él |
| `token_budget` | 2000 | Tope para las definiciones de herramientas |
| `threshold` de relevancia | 0.05 | La versión de documentos usa 0.1 |
| `max_messages` | 4 | Contexto principal de MemGPT. Los mensajes viejos van a `evicted` |
| `limit` del bloque | 300 | Caracteres. `near_limit` dispara en 0.8 |
| `w_relevance` | 0.6 | `w_importance` 0.2, `w_recency` 0.2 |
| `recency_halflife_s` | 86400.0 | La recencia vale 0.5 por vida media |

## Solución de problemas
type: troubleshooting
from: phases/11-llm-engineering/05-context-engineering/docs/en.md, phases/14-agent-engineering/07-memory-virtual-context-memgpt/docs/en.md, phases/14-agent-engineering/08-memory-blocks-sleep-time-compute/docs/en.md, phases/14-agent-engineering/09-hybrid-memory-mem0/docs/en.md, phases/14-agent-engineering/34-repo-memory-and-state/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El modelo ignora un hecho en el medio | Perdido en el medio | Hechos clave primero, consulta al final. Repite el punto clave al final |
| Las herramientas llenan la ventana | Cada herramienta enviada en cada llamada | Clasifica la intención y poda herramientas |
| La recuperación se ahoga en hechos obsoletos | Memoria rota | Consolida e invalida en una pasada de sueño |
| El agente obedece una nota inyectada vieja | Envenenamiento de memoria | Trata la memoria recuperada como texto no confiable |
| El agente recuerda pero no puede citar | Pérdida de citación | Guarda id de sesión e id de turno con cada escritura |
| El bloque toca su tope | Hinchazón de bloque | Resume antes de la escritura que cruza el tope |
| Un usuario ve hechos de otro | Ámbitos mezclados | Elige un ámbito para cada escritura |
| La sesión se reanuda con estado corrupto | Escritura no atómica | Archivo temporal, `fsync`, `os.replace` |

## Preguntas
type: qa
from: phases/11-llm-engineering/05-context-engineering/docs/en.md, phases/14-agent-engineering/07-memory-virtual-context-memgpt/docs/en.md, phases/14-agent-engineering/08-memory-blocks-sleep-time-compute/docs/en.md, phases/14-agent-engineering/09-hybrid-memory-mem0/docs/en.md, phases/14-agent-engineering/34-repo-memory-and-state/docs/en.md

- **¿Ventana más grande, sin memoria?** Los baselines de ventana 128k siguen perdiendo hechos de largo horizonte que un agente de ventana 4k con memoria externa sí captura.
- **¿Por qué sleep-time compute?** Los turnos primarios no esperan. El agente de sueño puede usar un modelo más fuerte y más lento.
- **¿Por qué tres almacenes?** Un solo almacén está mal para dos de las tres clases de consulta.
- **¿Cómo ordena la fusión?** Una suma ponderada de relevancia, importancia y recencia. Los pesos cambian por producto.
- **¿Qué va en la memoria de repo?** Id de tarea, archivos tocados, supuestos, bloqueos, próxima acción. No transcripciones crudas del chat.