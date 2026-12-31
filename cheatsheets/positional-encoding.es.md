---
id: positional-encoding
title: Positional Encoding: Sinusoidal, RoPE, ALiBi
code: PR
subtitle: Implementa y compara codificaciones de posición sinusoidales y aprendidas, RoPE, YaRN y ALiBi en Python.
hue: 285
sources: phases/07-transformers-deep-dive/04-positional-encoding, phases/19-capstone-projects/32-token-positional-embeddings, phases/10-llms-from-scratch/14-open-models-architecture-walkthroughs
source_hash: c52bb51c4688d3d8
---

## Lado a lado
type: comparison
from: phases/07-transformers-deep-dive/04-positional-encoding/docs/en.md, phases/19-capstone-projects/32-token-positional-embeddings/docs/en.md

| Esquema | Actúa sobre | Extrapolación | Coste de entrenamiento | Usado por |
|---|---|---|---|---|
| Sinusoidal absoluto | Embeddings, suma | pobre | gratis | transformer original, BERT temprano |
| Absoluto aprendido | Embeddings, lookup | ninguna | mínimo | GPT-2, GPT-3 |
| RoPE | Rota Q y K | buena con escalado | gratis | Llama 2/3/4, Qwen 2/3, Mistral, DeepSeek-V3, Kimi |
| RoPE + YaRN | Rota Q y K | excelente | etapa de ajuste fino | Qwen2-1M, Llama 3.1 128K |
| ALiBi | Scores de atención | excelente | gratis | BLOOM, MPT, Baichuan |

## Dónde actúa cada esquema
type: architecture
from: phases/07-transformers-deep-dive/04-positional-encoding/docs/en.md, phases/19-capstone-projects/32-token-positional-embeddings/docs/en.md

```arch
node | ids | 1,1 | IDs de tokens | (B, T) | client
node | tok | 2,1 | Embedding del token | (B, T, D) | store
node | abs | 3,1 | Sumar PE absoluto | sinusoidal o aprendido | process
node | qk | 4,1 | Q y K | por cabeza | process
node | rope | 4,2 | RoPE | rota Q y K | process
node | score | 3,2 | Scores | q por k sobre sqrt d | process
node | alibi | 2,2 | Sesgo ALiBi | menos m_h por distancia | process
node | soft | 1,2 | Softmax | después por V | process
edge | ids | tok | búsqueda
edge | tok | abs | suma
edge | abs | qk | X
edge | qk | rope | pos
edge | rope | score | producto punto
edge | score | alibi | suma
edge | alibi | soft |
```

## Los tres esquemas en código
type: annotated-code
lang: python
from: phases/07-transformers-deep-dive/04-positional-encoding/code/main.py

```python
def sinusoidal_pe(n, d, base=10000.0):  # se suma a los embeddings
    theta = pos / (base ** (2 * i / d))  # una frecuencia por par i
    pe[pos][2 * i] = math.sin(theta)  # dimensión par
    pe[pos][2 * i + 1] = math.cos(theta)  # dimensión impar
def apply_rope(x, pos, base=10000.0):  # se llama sobre Q y sobre K
    c = math.cos(theta)  # la misma theta de arriba
    out[2 * i] = a * c - b * s  # rotación 2D del par i
    out[2 * i + 1] = a * s + b * c
def alibi_slopes(n_heads):  # una pendiente por cabeza
    return [2 ** (-8 * (h + 1) / n_heads) for h in range(n_heads)]
row.append(-m * abs(i - j))  # sesgo para la pendiente m de la cabeza
row.append(float("-inf"))  # causal y j > i
```

## Tareas en código
type: task-table
span: 2
from: phases/07-transformers-deep-dive/04-positional-encoding/code/main.py, phases/19-capstone-projects/32-token-positional-embeddings/code/main.py, phases/19-capstone-projects/32-token-positional-embeddings/docs/en.md

| Tarea | Código |
|---|---|
| Tabla sinusoidal, n posiciones | `sinusoidal_pe(n, d, base=10000.0)` |
| Rotar un vector Q o K | `apply_rope(x, pos, base=10000.0)` |
| Sesgo ALiBi por cabeza | `alibi_bias(n_heads, seq_len, causal=True)` |
| Tabla aprendida, una fila por posición | `LearnedPositionalEmbedding(max_context_length, d_model)` |
| Tabla fija como buffer | `SinusoidalPositionalEmbedding(max_context_length, d_model)` |
| Sumar vectores de token y posición | `EmbeddingComposer(token_emb, learned_pos)` |
| Diagnóstico de similitud entre vecinos | `neighbour_cosine_curve(table, max_offset=8)` |
| Ejecutar el demo | `python3 code/main.py` |

## Comprobar la propiedad relativa de RoPE
type: flow
from: phases/07-transformers-deep-dive/04-positional-encoding/code/main.py, phases/07-transformers-deep-dive/04-positional-encoding/docs/en.md

1. **Vectores**: dibuja `q` y `k` con `rng.gauss(0, 1)`, `d = 16`.
2. **Rotar**: aplica `apply_rope(q, pq)` y `apply_rope(k, pk)` con la misma función.
3. **Puntaje**: calcula `dot(q_rot, k_rot)` para los pares (3, 5), (7, 9), (100, 102), (1024, 1026).
4. **Espera**: todas las filas con brecha=2 dan el mismo producto punto dentro del error de punto flotante.
5. **Barrido de base**: puntaje en `pos=4096` y `pos=4098` con base 10000, 100000, 1_000_000.
6. **Lectura**: una base mayor da una rotación más lenta y más contexto sin envoltura de fase.

## Valores por defecto y números
type: defaults
from: phases/07-transformers-deep-dive/04-positional-encoding/code/main.py, phases/19-capstone-projects/32-token-positional-embeddings/code/main.py, phases/10-llms-from-scratch/14-open-models-architecture-walkthroughs/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `base` | `10000.0` | Sinusoidal y RoPE |
| `rope_theta` | `500000.0` | Llama 3 8B, escalado desde 10k |
| `causal` | `True` | `alibi_bias` enmascara `j > i` |
| `DEFAULT_INIT_STD` | `0.02` | Inicialización de la tabla aprendida |
| `max_offset` | `8` | `neighbour_cosine_curve` |
| `max_context_length` | `128` | `DemoConfig` |
| `d_model` | `64` | Prueba 32, observa las bandas |
| Tabla aprendida de GPT-2 | 1024 | El contexto 1025 se sale del final |

## Contexto largo con RoPE
type: concepts
from: phases/07-transformers-deep-dive/04-positional-encoding/docs/en.md, phases/10-llms-from-scratch/14-open-models-architecture-walkthroughs/docs/en.md

- **base**: el escalador de frecuencia de RoPE. Auméntalo para extender el contexto en inferencia.
- **NTK-aware**: reescala `base` a `base * (scale_factor)^(d/(d-2))` al extender de 4K a 16K+.
- **YaRN**: interpolación por dimensión que preserva la entropía de la atención. Llama 3.1 128K la usa.
- **LongRoPE**: una búsqueda evolutiva elige factores de escala por dimensión. Phi-3-Long la usa.
- **Interpolación de posiciones**: reduce las posiciones por el factor de extensión. Ajuste fino con 1–5B tokens.
- **Resultado**: Llama 3 extendido de 8K a 128K de contexto con escalado de RoPE.

## Campos de config que conviene leer
type: command-table
from: phases/10-llms-from-scratch/14-open-models-architecture-walkthroughs/docs/en.md, phases/10-llms-from-scratch/14-open-models-architecture-walkthroughs/code/main.py, phases/07-transformers-deep-dive/04-positional-encoding/docs/en.md

| Comando | Qué hace |
|---|---|
| `rope_theta` | Frecuencia base de RoPE |
| `max_position_embeddings` | Longitud de contexto de entrenamiento |
| `model.config.rope_scaling` | Tipo y factor de escalado, por ejemplo yarn |
| `"position": "rope-yarn"` | Qwen 2.5 72B en la calculadora |
| `"position": "rope-sliding"` | Gemma 2 9B, RoPE más capas deslizantes |
| `"position": "learned"` | GPT-2 Small, 1024 posiciones |
| `sliding_window` | Últimos W tokens para capas deslizantes |
| `layer_types` | Qué capas son completas o deslizantes |

## Solución de problemas
type: troubleshooting
from: phases/19-capstone-projects/32-token-positional-embeddings/code/main.py, phases/19-capstone-projects/32-token-positional-embeddings/docs/en.md, phases/07-transformers-deep-dive/04-positional-encoding/docs/en.md, phases/07-transformers-deep-dive/04-positional-encoding/code/main.py, phases/10-llms-from-scratch/14-open-models-architecture-walkthroughs/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `seq_len <n> exceeds max_context_length <L>` | Entrada más larga que la tabla | Sube `max_context_length` |
| `d_model must be even for sinusoidal` | `d_model` impar | Usa un `d_model` par |
| `token and positional embeddings must share d_model` | Dos anchos distintos | Construye ambos con un solo `d_model` |
| Misma salida con tokens mezclados | Sin señal de posición | Añade un esquema de posición |
| El modelo aprendido falla más allá de la longitud entrenada | La fila no existe | Usa RoPE con escalado |
| Sinusoidal falla más allá de `max_len` | No hubo entrenamiento en esas posiciones | Usa RoPE o ALiBi |
| Misma brecha, scores de RoPE distintos | Rotación solo en Q o solo en K | Rota ambos con `apply_rope` |
| El contexto largo degrada con RoPE | Envoltura de fase con base pequeña | Sube `base`, prueba YaRN |

## Cuándo usar X
type: tips
from: phases/07-transformers-deep-dive/04-positional-encoding/docs/en.md, phases/19-capstone-projects/32-token-positional-embeddings/docs/en.md, phases/10-llms-from-scratch/14-open-models-architecture-walkthroughs/docs/en.md

- Usa RoPE para un modelo decoder nuevo. Todos los modelos Llama, Mistral, Qwen, DeepSeek y Gemma usan RoPE.
- Usa RoPE + YaRN cuando extiendas el contexto y puedas pagar una etapa de ajuste fino.
- Usa ALiBi cuando lo más importante sea la extrapolación de longitud y no quieras embeddings.
- Usa sinusoidal cuando quieras una tabla de entrada sin parámetros. Es histórica para los modelos frontier.
- Usa el absoluto aprendido solo con un contexto máximo fijo, como en GPT-2.
- Aplica RoPE y ALiBi en el paso de atención, no en la entrada.

## Preguntas
type: qa
from: phases/07-transformers-deep-dive/04-positional-encoding/docs/en.md, phases/19-capstone-projects/32-token-positional-embeddings/docs/en.md, phases/10-llms-from-scratch/14-open-models-architecture-walkthroughs/docs/en.md

- **¿Por qué necesita posición la atención?** Es ciega al orden. Filas de `X` mezcladas dan filas de salida mezcladas.
- **¿Por qué RoPE es relativo?** El producto punto recoge un cos de la brecha por theta en cada par.
- **¿Sumar o concatenar?** Sumar. Mantiene `D` constante a través de la red.
- **¿Coste de parámetros?** Lo aprendido añade `max_context_length * D`. Sinusoidal añade cero.
- **¿Por qué ganó RoPE?** Sin cambios de arquitectura, posición relativa y una perilla `base` para contexto largo.
- **¿Aprendido vs sinusoidal al inicio?** Los vecinos aprendidos se ven aleatorios. El sinusoidal decae suavemente.