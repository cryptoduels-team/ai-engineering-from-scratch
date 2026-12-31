---
id: speculative-decoding
title: Speculative Decoding: Draft, EAGLE, MTP
code: SD
subtitle: Generación de borradores y verificación sin pérdida de calidad. Variantes, aceleración, controles y ajustes de vLLM.
hue: 252
sources: phases/07-transformers-deep-dive/16-speculative-decoding, phases/10-llms-from-scratch/15-speculative-decoding-eagle3, phases/10-llms-from-scratch/18-multi-token-prediction, phases/10-llms-from-scratch/25-speculative-decoding, phases/17-infrastructure-and-production/05-eagle3-speculative-decoding, phases/19-capstone-projects/14-speculative-decoding-server
source_hash: defbe2502f92af6a
---

## Tipos de draft lado a lado
type: comparison
from: phases/10-llms-from-scratch/15-speculative-decoding-eagle3/docs/en.md, phases/10-llms-from-scratch/18-multi-token-prediction/docs/en.md, phases/07-transformers-deep-dive/16-speculative-decoding/docs/en.md

| Factor | Draft vanilla | Medusa | EAGLE-3 | MTP (DeepSeek-V3) |
|---|---|---|---|---|
| Borrador | LLM pequeño aparte | Cabezas LM extra sobre el verificador | Fusión multicapa + TTT | 1 bloque transformer + proyección |
| Cuándo se entrena | Reusa un modelo existente | Etapa SFT sobre el verificador | Posentrenamiento | Durante el preentrenamiento |
| Coste de entrenamiento | Ninguno | ~1B tokens SFT | ~60-200B tokens | ~10% de preentrenamiento más lento |
| `α` | 0.55-0.70 | 0.65-0.75 | 0.88-0.92 | 0.80+ en profundidad 1 |
| Aceleración | 1.8-2.3× | 2-3× | 3.5-6.5× | 1.8× |
| Segundo modelo | Sí | No | Cabeza de borrador diminuta | No, parte del modelo |
| Pesos existentes | Sí | Necesita ajuste fino | Sí | No, reentrenar |

## Un paso especulativo
type: flow
span: 2
from: phases/07-transformers-deep-dive/16-speculative-decoding/docs/en.md, phases/10-llms-from-scratch/15-speculative-decoding-eagle3/docs/en.md

1. **Draft**: el modelo barato $M_p$ propone $N$ tokens con probabilidades $p_1 \ldots p_N$.
2. **Verifica**: el verificador $M_q$ corre sobre el prefijo más los borradores y devuelve $q_1 \ldots q_{N+1}$.
3. **Acepta**: camina de izquierda a derecha. Acepta con probabilidad $\min(1, q_i(d_i) / p_i(d_i))$.
4. **Rechaza**: en el primer rechazo, muestrea de $(q_j - p_j)_+$ normalizado. Descarta los borradores posteriores.
5. **Bonus**: cuando los $N$ aceptan, muestrea un token más desde $q_{N+1}$.
6. **Retroceso**: fija la caché KV a la longitud del prefijo aceptado.
7. **Resultado**: la salida tiene distribución idéntica a la del verificador solo.

## El bucle en código
type: annotated-code
lang: python
from: phases/10-llms-from-scratch/15-speculative-decoding-eagle3/code/main.py

```python
for i, d in enumerate(drafts):
    u = rng.random()
    ratio = q_prob / p_prob if p_prob > 0 else float("inf")   # q verifica, p propone
    if u < min(1.0, ratio):
        emitted.append(d)
        kv.extend(1)   # aceptado: se añade un token a la caché
    else:
        correction = sample(residual(q, p), rng)   # (q - p)+ normalizado de nuevo
        emitted.append(correction)
        kv.truncate_to(prefix_len + len(emitted))   # revierte la caché KV
        return emitted, 1   # una pasada del verificador
bonus = sample(q, rng)   # si acepta los N, gana un token
emitted.append(bonus)
```

## Componentes del servicio de inferencia
type: architecture
from: phases/19-capstone-projects/14-speculative-decoding-server/docs/en.md

```arch
node | client | 1,1 | Entrada de peticiones | chat completions | client
node | server | 2,1 | vLLM o SGLang | una réplica por GPU | process
node | draft | 3,1 | Borrador | cabezas EAGLE-3 o ngram | model
node | target | 4,1 | Objetivo | cuantizado FP8 o INT4 | gpu
node | verify | 4,2 | Verificación | k tokens de borrador en una pasada | process
node | stream | 3,2 | Flujo de tokens | prefijo aceptado al cliente | client
node | metrics | 2,2 | Métricas Prometheus | aceptación, espera de cola, p99 | store
node | hpa | 1,2 | HPA | escala por espera de cola | queue
edge | client | server |
edge | server | draft |
edge | draft | target | k tokens
edge | target | verify |
edge | verify | stream | aceptar, remuestrear
edge | stream | metrics |
edge | metrics | hpa |
```

## Comandos
type: command-table
span: 2
from: phases/07-transformers-deep-dive/16-speculative-decoding/docs/en.md, phases/10-llms-from-scratch/15-speculative-decoding-eagle3/docs/en.md, phases/10-llms-from-scratch/25-speculative-decoding/code/main.py

| Comando | Qué hace |
|---|---|
| `vllm serve <model> --speculative-config '{"method": "eagle", "model": "<draft>", "num_speculative_tokens": 5}'` | Cabeza de borrador EAGLE |
| `--speculative-config '{"method": "draft_model", "model": "meta-llama/Llama-3.2-1B-Instruct", "num_speculative_tokens": 5}'` | Modelo de borrador vanilla |
| `--speculative-config '{"model": "<draft>", "num_speculative_tokens": 5, "method": "eagle3"}'` | Borrador EAGLE-3 |
| `python main.py --vocab 64 --alpha 0.75 --k 4 --samples 50000` | Regla de rechazo, barrido de alpha, demo de máscara de árbol |

## Funciones en las lecciones
type: task-table
from: phases/07-transformers-deep-dive/16-speculative-decoding/code/main.py, phases/10-llms-from-scratch/15-speculative-decoding-eagle3/code/main.py, phases/10-llms-from-scratch/18-multi-token-prediction/code/main.py, phases/10-llms-from-scratch/25-speculative-decoding/code/main.py, phases/17-infrastructure-and-production/05-eagle3-speculative-decoding/code/main.py, phases/19-capstone-projects/14-speculative-decoding-server/code/main.py

| Tarea | Código |
|---|---|
| Residual en el rechazo | `residual(q, p)` |
| Un paso con rollback de KV | `spec_step(q, p, N, kv, rng)` |
| Tokens por verificación | `expected_tokens_per_verify(alpha, N)` |
| Wall time por token | `wall_time_per_token(alpha, N, c)` |
| Aceleración para una configuración | `expected_speedup(p)` |
| Máscara de verificación en árbol | `tree_attention_mask(tree)` |
| Comprobación de distribución | `chi_square(observed, expected)` |
| Aceptación medida | `m.acceptance_rate(k)` |

## Cálculo de la aceleración
type: concepts
from: phases/10-llms-from-scratch/15-speculative-decoding-eagle3/docs/en.md, phases/10-llms-from-scratch/25-speculative-decoding/docs/en.md, phases/17-infrastructure-and-production/05-eagle3-speculative-decoding/docs/en.md, phases/10-llms-from-scratch/18-multi-token-prediction/docs/en.md

- **Tokens por verificación**: $\mathbb{E}[\text{accepted}] = \frac{1 - \alpha^{N+1}}{1 - \alpha}$
- **Ejemplo**: `α = 0.8, K = 4` da 3.36 tokens por pasada directa.
- **Tiempo de reloj por token**: `(N * c + 1) / E[accepted]`, con `c = cost(draft) / cost(verifier)`.
- **Palanca mayor**: la tasa de aceptación `α` mueve la aceleración más que la longitud de borrador `N`.
- **Forma de producción**: `S(alpha, K) = (1 + K*alpha) / (1 + verify_overhead)`
- **Punto de equilibrio**: `alpha_breakeven = verify_overhead / K`. Sube con la concurrencia.
- **Pérdida MTP**: $L_{\text{MTP}} = \frac{\lambda}{D} \sum_{k=1}^{D} L_k$, `lambda` 0.3 luego 0.1.

## Valores por defecto del script
type: defaults
from: phases/10-llms-from-scratch/25-speculative-decoding/code/main.py, phases/17-infrastructure-and-production/05-eagle3-speculative-decoding/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `--vocab` | 32 | Tamaño de vocabulario, al menos 2 |
| `--alpha` | 0.75 | Tasa de aceptación objetivo en (0, 1] |
| `--k` | 4 | Longitud de borrador, al menos 1 |
| `--samples` | 20000 | Conteo de muestras |
| `--seed` | 0 | Semilla aleatoria |
| `n_tokens` | 1000 | Tokens por ejecución de `simulate_tail` |

## Solución de problemas
type: troubleshooting
span: 1
from: phases/17-infrastructure-and-production/05-eagle3-speculative-decoding/docs/en.md, phases/07-transformers-deep-dive/16-speculative-decoding/docs/en.md, phases/10-llms-from-scratch/15-speculative-decoding-eagle3/docs/en.md, phases/10-llms-from-scratch/25-speculative-decoding/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Sin ganancia tras el despliegue | La decodificación especulativa es optativa | Fija `speculative_config` explícitamente |
| ITL medio baja, ITL P99 sube | Los drafts rechazados toman dos pasadas | Vigila el ITL P99, ajusta antes de enviar |
| `α` por debajo de 0.55 en tráfico | Borrador entrenado con datos generales | Entrena un borrador de dominio o desactívalo |
| `α` colapsa | Muestreo creativo a alta temperatura | Recurre a la decodificación plana |
| Sin ganancia con alta concurrencia | El batching ya llena los FLOPs | Mide el break-even a esa concurrencia |
| Cache incorrecta tras un rechazo | Las entradas más allá de `j-1` quedan escritas | Trunca al prefijo aceptado |
| La ganancia es pequeña en un modelo diminuto | El borrador no es mucho más barato | Omite la decodificación especulativa por debajo de 3B |

## Cuándo usar cada draft
type: tips
from: phases/07-transformers-deep-dive/16-speculative-decoding/docs/en.md, phases/10-llms-from-scratch/18-multi-token-prediction/docs/en.md, phases/17-infrastructure-and-production/05-eagle3-speculative-decoding/docs/en.md, phases/10-llms-from-scratch/15-speculative-decoding-eagle3/docs/en.md

- Usa un borrador vanilla para un prototipo rápido sin entrenamiento.
- Usa cabezas Medusa cuando puedas hacer ajuste fino del verificador.
- Usa EAGLE-2 o EAGLE-3 en producción para velocidad máxima.
- Usa lookahead cuando no quieras borrador, ni entrenamiento, ni parámetros extra. Espera 1.3 a 1.6×.
- Usa MTP cuando controles el preentrenamiento y el tamaño oculto sea de al menos 4096.
- Usa la decodificación especulativa para latencia de chat, código y salida JSON, y generaciones largas.
- Omítelo para salidas de menos de 50 tokens y trabajos offline con lote 1.

## Abreviaturas
type: glossary
from: phases/10-llms-from-scratch/15-speculative-decoding-eagle3/docs/en.md, phases/17-infrastructure-and-production/05-eagle3-speculative-decoding/docs/en.md, phases/10-llms-from-scratch/18-multi-token-prediction/docs/en.md, phases/19-capstone-projects/14-speculative-decoding-server/docs/en.md

- **α**: tasa de aceptación. Probabilidad por token de que el verificador acepte un borrador.
- **K o N**: longitud de borrador. Típico 4-8 tokens por pasada del objetivo.
- **EAGLE**: borrador diminuto condicionado a los estados ocultos del verificador.
- **TTT**: training-time test. El borrador ve sus propias salidas durante el entrenamiento.
- **MTP**: multi-token prediction. Un módulo predice un token `k` posiciones adelante.
- **P99 ITL**: la métrica de cola que hay que vigilar tras activar la decodificación especulativa. No la P50.
- **HPA**: autoescala el servidor por espera de cola, no por CPU.

## Preguntas
type: qa
from: phases/07-transformers-deep-dive/16-speculative-decoding/docs/en.md, phases/10-llms-from-scratch/15-speculative-decoding-eagle3/docs/en.md, phases/10-llms-from-scratch/18-multi-token-prediction/docs/en.md, phases/17-infrastructure-and-production/05-eagle3-speculative-decoding/docs/en.md

- **¿La decodificación especulativa cambia la calidad de la salida?** No. La salida coincide exactamente con la distribución del verificador.
- **¿Por qué la decodificación deja espacio para esto?** La decodificación está ligada a memoria. El cómputo queda ocioso.
- **¿Cómo leo alpha en vLLM V1?** Divide `spec_decode_metrics.accepted_tokens_per_request` por la longitud de borrador.
- **¿Qué cambió EAGLE-3?** Elimina la pérdida de características y entrena con prueba en el tiempo.
- **¿Por qué MTP es un buen borrador?** Los módulos secuenciales mantienen la cadena causal, como un decodificador.