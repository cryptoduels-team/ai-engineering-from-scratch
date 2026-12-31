---
id: prompt-engineering
title: Prompt Engineering
code: PE
subtitle: Redacta prompts, añade ejemplos y razonamiento, combina votos y distribuye el contexto. Ejemplos en Python.
hue: 230
sources: phases/11-llm-engineering/01-prompt-engineering, phases/11-llm-engineering/02-few-shot-cot, phases/11-llm-engineering/05-context-engineering, phases/11-llm-engineering/15-prompt-caching
source_hash: 3156fd874b6b7119
---

## Qué entra en la ventana
type: architecture
from: phases/11-llm-engineering/05-context-engineering/docs/en.md

```arch
node | sys | 1,1 | Prompt de sistema | unos 500 tokens
node | tools | 2,1 | Definiciones de herramientas | 2K a 8K tokens
node | ret | 3,1 | Contexto recuperado | 2K a 10K tokens
node | hist | 4,1 | Historial de conversación | 2K a 20K tokens
node | shots | 4,2 | Ejemplos few-shot | 1K a 3K tokens
node | query | 3,2 | Consulta del usuario | 100 a 500 tokens
node | gen | 2,2 | Presupuesto de generación | 2K a 8K tokens
node | win | 1,2 | Ventana de contexto | entrada más salida
edge | sys | tools |
edge | tools | ret |
edge | ret | hist |
edge | hist | shots |
edge | shots | query |
edge | query | gen |
edge | gen | win | total
```

## Ensambla contexto por consulta
type: flow
from: phases/11-llm-engineering/05-context-engineering/code/main.py, phases/11-llm-engineering/05-context-engineering/docs/en.md

1. **ContextBudget**: los tokens disponibles son `max_tokens` menos `generation_reserve`.
2. **System prompt**: asigna primero, hasta 1000 tokens.
3. **select_tools**: `classify_intent` elige intenciones. Guarda las herramientas que coinciden dentro de 2000 tokens.
4. **score_relevance**: guarda documentos con solapamiento de palabras de 0.05 o más.
5. **reorder_lost_in_middle**: los mejores documentos en ambos extremos. Asigna hasta 3000.
6. **ConversationManager**: turnos viejos resumidos más turnos recientes, hasta 5000.
7. **Consulta del usuario**: asigna al final, hasta 500 tokens.

## Tareas en código
type: task-table
from: phases/11-llm-engineering/01-prompt-engineering/code/prompt_engineering.py, phases/11-llm-engineering/02-few-shot-cot/code/advanced_prompting.py, phases/11-llm-engineering/05-context-engineering/code/main.py

| Tarea | Código |
|---|---|
| Construir un prompt desde un patrón | `build_prompt("persona", <variables>)` |
| Construir una lista de mensajes multiturno | `build_multi_turn(<pattern>, <turns>)` |
| Puntuar una salida | `score_response(<text>, <criteria>)` |
| Prompt few-shot CoT | `build_cot_prompt(question, examples, num_examples=3)` |
| Voto de mayoría sobre muestras | `self_consistency_solve(question, examples, client, model, n_samples=5)` |
| CoT, luego voto, luego ToT | `solve_with_escalation(question, examples, client, model)` |
| Presupuestar la ventana | `ContextBudget(max_tokens=128000, generation_reserve=4000)` |
| Podar herramientas por intención | `select_tools(query, token_budget=2000)` |

## Voto de self-consistency
type: annotated-code
lang: python
from: phases/11-llm-engineering/02-few-shot-cot/code/advanced_prompting.py

```python
system, user = build_cot_prompt(question, examples)  # 3 ejemplos resueltos
answers = []
for _ in range(n_samples):                       # n_samples=5
    text = call_llm(client, model, system, user, temperature=0.7)
    answer = extract_answer(text)                # lee "The answer is <n>"
    if answer is not None:
        answers.append(answer)
vote_counts = Counter(answers)
best_answer = vote_counts.most_common(1)[0][0]   # respuesta mayoritaria
confidence = vote_counts[best_answer] / len(answers)
if confidence >= 0.8 and single_answer == sc_answer:
    ...                                          # acepta el voto
tree_of_thought_solve(question, client, model, breadth=3, depth=2)  # si no
```

## Elige una técnica de razonamiento
type: command-table
from: phases/11-llm-engineering/02-few-shot-cot/docs/en.md

| Comando | Qué hace |
|---|---|
| Zero-shot | Tareas simples. 1 llamada, sin sobrecarga |
| Few-shot | Ajuste de formato. 200-500 tokens extra |
| Zero-shot CoT | Añade "Let's think step by step". 50-200 tokens |
| Few-shot CoT | Mejor precisión por llamada. 300-600 tokens |
| Self-consistency, N=5 | Razonamiento de alto riesgo. Coste 5x de tokens |
| Tree-of-Thought | Búsqueda y planificación. 10-40+ llamadas |
| ReAct | Razonamiento anclado en conocimiento. 3-10+ llamadas |
| Prompt chaining | Tareas multi-paso complejas. 2-5 llamadas |

## Anatomía y patrones del prompt
type: concepts
from: phases/11-llm-engineering/01-prompt-engineering/docs/en.md, phases/11-llm-engineering/05-context-engineering/docs/en.md

- **Mensaje de sistema**: identidad, reglas y restricciones. Persiste entre turnos.
- **Mensaje de usuario**: la tarea. Cambia cada turno.
- **Prefill del asistente**: una respuesta parcial como `{` que fija el formato.
- **Rol**: un rol específico estrecha la distribución de salida.
- **Restricciones**: negativos "Do NOT", positivos "Always", condicionales "If X then Y".
- **Delimitadores**: etiquetas XML como `<analysis>` separan las secciones.
- **Claridad**: declara formato, largo, audiencia, incluir y excluir, un ejemplo.
- **Lost in the middle**: 85-90% de precisión al inicio o al final, 60-70% en el medio.

## Valores por defecto y números
type: defaults
from: phases/11-llm-engineering/01-prompt-engineering/docs/en.md, phases/11-llm-engineering/02-few-shot-cot/docs/en.md, phases/11-llm-engineering/02-few-shot-cot/code/advanced_prompting.py, phases/11-llm-engineering/05-context-engineering/code/main.py

| Ajuste | Defecto | Nota |
|---|---|---|
| Temperatura, extracción y código | 0.0 | Top-p 1.0. También para pruebas de prompt |
| Temperatura, resumen | 0.3 | Top-p 0.9 |
| Temperatura, Q&A general | 0.7 | Top-p 0.95 |
| Ejemplos few-shot | 3-5 | uno por etiqueta con muchas etiquetas |
| `n_samples` | 5 | a temperatura 0.7. N=3 es el voto mínimo |
| Confianza de voto para aceptar | 0.8 | bajo ella, escala a Tree-of-Thought |
| `generation_reserve` | 4000 | tokens libres para la respuesta |
| Tamaño del system prompt | 500 tokens | para la mayoría de tareas |

## Solución de problemas
type: troubleshooting
from: phases/11-llm-engineering/01-prompt-engineering/docs/en.md, phases/11-llm-engineering/02-few-shot-cot/docs/en.md, phases/11-llm-engineering/05-context-engineering/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Salida genérica, calidad media | Tarea vaga, rol genérico | Da un rol, formato, largo y audiencia concretos |
| Disparate con confianza | Rol demasiado raro en los datos de entrenamiento | Usa un rol menos estrecho |
| El modelo sigue una regla y descarta otra | Instrucciones contradictorias | Audita el prompt en busca de conflictos |
| La calidad de la tarea cae | 2,000 palabras de reglas | Mantén el system prompt bajo 500 tokens |
| El texto del usuario sobreescribe las reglas | Inyección de prompts | Valida la entrada, usa delimitadores, filtra la salida |
| Todos los votos idénticos | Muestras a temperatura 0.0 | Muestrea a 0.7 |
| Los votos no se pueden comparar | Sin formato fijo de respuesta | Termina con "The answer is [number]" |
| Hecho clave ignorado | Hecho en el medio de un contexto largo | Pónlo al inicio o al final, o repítelo al final |

## Abreviaturas
type: glossary
from: phases/11-llm-engineering/01-prompt-engineering/docs/en.md, phases/11-llm-engineering/02-few-shot-cot/docs/en.md, phases/11-llm-engineering/05-context-engineering/docs/en.md

- **CoT**: Razonamiento en cadena (Chain-of-Thought). Tokens de razonamiento antes de la respuesta final.
- **ToT**: Árbol de pensamiento (Tree-of-Thought). Genera, puntúa y poda ramas de razonamiento.
- **ReAct**: bucle Thought, Action, Observation con herramientas.
- **Self-consistency**: N muestras a temperatura mayor que 0, voto de mayoría.
- **Top-p**: muestreo de núcleo. El menor conjunto de tokens con probabilidad acumulada p.
- **Few-shot**: 2-10 ejemplos de entrada y salida en el prompt.
- **NIAH**: Needle in a Haystack. Prueba el recall por posición en contexto largo.

## Preguntas
type: qa
from: phases/11-llm-engineering/01-prompt-engineering/docs/en.md, phases/11-llm-engineering/02-few-shot-cot/docs/en.md

- **¿Por qué ayuda CoT?** Cada token de razonamiento es contexto para el siguiente. Extiende la profundidad de cómputo.
- **¿Cuándo perjudica CoT?** Recall simple y clasificación de un paso. Añade 50-200 tokens.
- **¿CoT en un modelo de razonamiento?** No. Razona internamente. La frase es redundante.
- **¿Por qué probar a temperatura 0 primero?** Separa la calidad del prompt del ruido del muestreo.
- **¿Temperatura y top-p juntos?** No. Usa uno. Interactúan de forma impredecible.

## Consejos
type: tips
from: phases/11-llm-engineering/02-few-shot-cot/docs/en.md, phases/11-llm-engineering/05-context-engineering/docs/en.md, phases/11-llm-engineering/15-prompt-caching/docs/en.md

- Elige ejemplos similares a la entrada. Cubre cada etiqueta.
- Pon las instrucciones críticas primero y la consulta al final.
- Descarta chunks recuperados bajo un umbral de relevancia. Una mala recuperación es peor que ninguna.
- Incluye solo las herramientas que la intención necesita. Los tokens de herramientas caen 60-80%.
- Resume la historia pasada un umbral como 5,000 tokens.
- Para el caché de prompts, pon las partes estables arriba y las variables abajo.
