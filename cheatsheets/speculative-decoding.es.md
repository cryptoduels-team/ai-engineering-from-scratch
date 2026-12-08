---
id: speculative-decoding
title: Speculative Decoding: Draft, EAGLE, MTP
code: SD
subtitle: Draft and verify with no quality loss. Vanilla, Medusa, EAGLE-3 and MTP drafts, speedup math, vLLM config, gates.
hue: 252
sources: phases/07-transformers-deep-dive/16-speculative-decoding, phases/10-llms-from-scratch/15-speculative-decoding-eagle3, phases/10-llms-from-scratch/18-multi-token-prediction, phases/10-llms-from-scratch/25-speculative-decoding, phases/17-infrastructure-and-production/05-eagle3-speculative-decoding, phases/19-capstone-projects/14-speculative-decoding-server
source_hash: defbe2502f92af6a
---

## Tipos de draft lado a lado
type: comparison
from: phases/10-llms-from-scratch/15-speculative-decoding-eagle3/docs/en.md, phases/10-llms-from-scratch/18-multi-token-prediction/docs/en.md, phases/07-transformers-deep-dive/16-speculative-decoding/docs/en.md

| Factor | Draft vanilla | Medusa | EAGLE-3 | MTP (DeepSeek-V3) |
|---|---|---|---|---|
| Draft | LLM pequeño aparte | Cabezas LM extra sobre el verifier | Fusión de features multicapa + TTT | 1 bloque transformer + proyección |
| Cuándo se entrena | Reusa un modelo existente | Etapa SFT sobre el verifier | Post-preentrenamiento | Durante el preentrenamiento |
| Coste de entrenamiento | Ninguno | ~1B tokens SFT | ~60-200B tokens | ~10% de preentrenamiento más lento |
| `α` | 0.55-0.70 | 0.65-0.75 | 0.88-0.92 | 0.80+ en profundidad 1 |
| Speedup | 1.8-2.3× | 2-3× | 3.5-6.5× | 1.8× |
| Segundo modelo | Sí | No | Cabeza de draft diminuta | No, parte del modelo |
| Pesos existentes | Sí | Necesita fine-tune | Sí | No, reentrenar |

## Un paso especulativo
type: flow
from: phases/07-transformers-deep-dive/16-speculative-decoding/docs/en.md, phases/10-llms-from-scratch/15-speculative-decoding-eagle3/docs/en.md

1. **Draft**: el modelo barato $M_p$ propone $N$ tokens con probabilidades $p_1 \ldots p_N$.
2. **Verify**: el verifier $M_q$ corre una vez sobre el prefijo más los drafts. Devuelve $q_1 \ldots q_{N+1}$.
3. **Accept**: camina de izquierda a derecha. Acepta con probabilidad $\min(1, q_i(d_i) / p_i(d_i))$.
4. **Reject**: en el primer rechazo, muestrea de $(q_j - p_j)_+$ normalizado. Descarta los drafts posteriores.
5. **Bonus**: cuando los $N$ aceptan, muestrea un token más desde $q_{N+1}$.
6. **Rollback**: fija la cache KV a la longitud del prefijo aceptado.
7. **Resultado**: la salida tiene distribución idéntica a la del verifier solo.

## El loop en código
type: annotated-code
lang: python
from: phases/10-llms-from-scratch/15-speculative-decoding-eagle3/code/main.py

```python
for i, d in enumerate(drafts):
    u = rng.random()
    ratio = q_prob / p_prob if p_prob > 0 else float("inf")   # q verifier, p draft
    if u < min(1.0, ratio):
        emitted.append(d)
        kv.extend(1)   # accepted: cache grows by one
    else:
        correction = sample(residual(q, p), rng)   # (q - p)+ renormalized
        emitted.append(correction)
        kv.truncate_to(prefix_len + len(emitted))   # KV rollback
        return emitted, 1   # one verifier forward
bonus = sample(q, rng)   # all N accepted: free token
emitted.append(bonus)
```

## Stack de serving
type: architecture
from: phases/19-capstone-projects/14-speculative-decoding-server/docs/en.md

```arch
node | client | 1,1 | Request ingress | chat completions | client
node | server | 2,1 | vLLM or SGLang | one replica per GPU | process
node | draft | 3,1 | Draft | EAGLE-3 heads or ngram | model
node | target | 4,1 | Target | FP8 or INT4 quantized | gpu
node | verify | 4,2 | Verify pass | k draft tokens in one pass | process
node | stream | 3,2 | Token stream | accepted prefix to client | client
node | metrics | 2,2 | Prometheus metrics | acceptance, queue wait, p99 | store
node | hpa | 1,2 | HPA | scales on queue wait | queue
edge | client | server |
edge | server | draft |
edge | draft | target | k tokens
edge | target | verify |
edge | verify | stream | accept, resample
edge | stream | metrics |
edge | metrics | hpa |
```

## Comandos
type: command-table
span: 2
from: phases/07-transformers-deep-dive/16-speculative-decoding/docs/en.md, phases/10-llms-from-scratch/15-speculative-decoding-eagle3/docs/en.md, phases/10-llms-from-scratch/25-speculative-decoding/code/main.py

| Comando | Qué hace |
|---|---|
| `vllm serve <model> --speculative-config '{"method": "eagle", "model": "<draft>", "num_speculative_tokens": 5}'` | Cabeza de draft EAGLE |
| `--speculative-config '{"method": "draft_model", "model": "meta-llama/Llama-3.2-1B-Instruct", "num_speculative_tokens": 5}'` | Modelo de draft vanilla |
| `--speculative-config '{"model": "<draft>", "num_speculative_tokens": 5, "method": "eagle3"}'` | Draft EAGLE-3 |
| `python main.py --vocab 64 --alpha 0.75 --k 4 --samples 50000` | Regla de rechazo, barrido de alpha, demo de máscara de árbol |

## Funciones en las lecciones
type: task-table
from: phases/07-transformers-deep-dive/16-speculative-decoding/code/main.py, phases/10-llms-from-scratch/15-speculative-decoding-eagle3/code/main.py, phases/10-llms-from-scratch/18-multi-token-prediction/code/main.py, phases/10-llms-from-scratch/25-speculative-decoding/code/main.py, phases/17-infrastructure-and-production/05-eagle3-speculative-decoding/code/main.py, phases/19-capstone-projects/14-speculative-decoding-server/code/main.py

| Tarea | Código |
|---|---|
| Residual en el rechazo | `residual(q, p)` |
| Un paso con rollback de KV | `spec_step(q, p, N, kv, rng)` |
| Tokens por verify | `expected_tokens_per_verify(alpha, N)` |
| Wall time por token | `wall_time_per_token(alpha, N, c)` |
| Speedup para una config | `expected_speedup(p)` |
| Máscara de verify en árbol | `tree_attention_mask(tree)` |
| Comprobación de distribución | `chi_square(observed, expected)` |
| Aceptación medida | `m.acceptance_rate(k)` |

## Matemática del speedup
type: concepts
from: phases/10-llms-from-scratch/15-speculative-decoding-eagle3/docs/en.md, phases/10-llms-from-scratch/25-speculative-decoding/docs/en.md, phases/17-infrastructure-and-production/05-eagle3-speculative-decoding/docs/en.md, phases/10-llms-from-scratch/18-multi-token-prediction/docs/en.md

- **Tokens por verify**: $\mathbb{E}[\text{accepted}] = \frac{1 - \alpha^{N+1}}{1 - \alpha}$
- **Ejemplo**: `α = 0.8, K = 4` da 3.36 tokens por forward.
- **Wall time por token**: `(N * c + 1) / E[accepted]`, con `c = cost(draft) / cost(verifier)`.
- **Palanca mayor**: la tasa de aceptación `α` mueve el speedup más que la longitud de draft `N`.
- **Forma de producción**: `S(alpha, K) = (1 + K*alpha) / (1 + verify_overhead)`
- **Break-even**: `alpha_breakeven = verify_overhead / K`. Sube con la concurrencia.
- **Loss MTP**: $L_{\text{MTP}} = \frac{\lambda}{D} \sum_{k=1}^{D} L_k$, `lambda` 0.3 luego 0.1.

## Valores por defecto del script
type: defaults
from: phases/10-llms-from-scratch/25-speculative-decoding/code/main.py, phases/17-infrastructure-and-production/05-eagle3-speculative-decoding/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `--vocab` | 32 | Tamaño de vocabulario, al menos 2 |
| `--alpha` | 0.75 | Tasa de aceptación objetivo en (0, 1] |
| `--k` | 4 | Longitud de draft, al menos 1 |
| `--samples` | 20000 | Conteo de muestras |
| `--seed` | 0 | Seed aleatoria |
| `n_tokens` | 1000 | Tokens por run de `simulate_tail` |

## Solución de problemas
type: troubleshooting
from: phases/17-infrastructure-and-production/05-eagle3-speculative-decoding/docs/en.md, phases/07-transformers-deep-dive/16-speculative-decoding/docs/en.md, phases/10-llms-from-scratch/15-speculative-decoding-eagle3/docs/en.md, phases/10-llms-from-scratch/25-speculative-decoding/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Sin speedup tras el deploy | El spec decode es opt-in | Fija `speculative_config` explícitamente |
| ITL medio baja, ITL P99 sube | Los drafts rechazados toman dos pasadas | Vigila el ITL P99, ajusta antes de enviar |
| `α` por debajo de 0.55 en tráfico | Draft entrenado con datos generales | Entrena un draft de dominio o desactívalo |
| `α` colapsa | Muestreo creativo a alta temperatura | Recurre a decode plano |
| Sin ganancia con alta concurrencia | El batching ya llena los FLOPs | Mide el break-even a esa concurrencia |
| Cache incorrecta tras un rechazo | Las entradas más allá de `j-1` quedan escritas | Trunca al prefijo aceptado |
| La ganancia es pequeña en un modelo diminuto | El draft no es mucho más barato | Omite spec decode por debajo de 3B |

## Cuándo usar cada draft
type: tips
from: phases/07-transformers-deep-dive/16-speculative-decoding/docs/en.md, phases/10-llms-from-scratch/18-multi-token-prediction/docs/en.md, phases/17-infrastructure-and-production/05-eagle3-speculative-decoding/docs/en.md, phases/10-llms-from-scratch/15-speculative-decoding-eagle3/docs/en.md

- Usa un draft vanilla para un prototipo rápido sin entrenamiento.
- Usa cabezas Medusa cuando puedas hacer fine-tune del verifier.
- Usa EAGLE-2 o EAGLE-3 en producción para velocidad máxima.
- Usa lookahead cuando no quieras draft, ni entrenamiento, ni parámetros extra. Espera 1.3 a 1.6×.
- Usa MTP cuando controles el preentrenamiento y el hidden size sea de al menos 4096.
- Usa spec decode para latencia de chat, código y salida JSON, y generaciones largas.
- Omítelo para salidas de menos de 50 tokens y jobs offline batch-1.

## Abreviaturas
type: glossary
from: phases/10-llms-from-scratch/15-speculative-decoding-eagle3/docs/en.md, phases/17-infrastructure-and-production/05-eagle3-speculative-decoding/docs/en.md, phases/10-llms-from-scratch/18-multi-token-prediction/docs/en.md, phases/19-capstone-projects/14-speculative-decoding-server/docs/en.md

- **α**: tasa de aceptación. Probabilidad por token de que el verifier acepte un draft.
- **K o N**: longitud de draft. Típico 4-8 tokens por forward del target.
- **EAGLE**: draft diminuto condicionado a los hidden states del verifier.
- **TTT**: training-time test. El draft ve sus propias salidas durante el entrenamiento.
- **MTP**: multi-token prediction. Un módulo predice un token `k` posiciones adelante.
- **P99 ITL**: la métrica de cola que hay que vigilar tras activar spec decode. No la P50.
- **HPA**: autoescala el servidor por espera de cola, no por CPU.

## Preguntas
type: qa
from: phases/07-transformers-deep-dive/16-speculative-decoding/docs/en.md, phases/10-llms-from-scratch/15-speculative-decoding-eagle3/docs/en.md, phases/10-llms-from-scratch/18-multi-token-prediction/docs/en.md, phases/17-infrastructure-and-production/05-eagle3-speculative-decoding/docs/en.md

- **¿El spec decode cambia la calidad de la salida?** No. La salida casa exactamente con la distribución del verifier.
- **¿Por qué el decode deja espacio para esto?** El decode está ligado a memoria. El cómputo queda ocioso.
- **¿Cómo leo alpha en vLLM V1?** Divide `spec_decode_metrics.accepted_tokens_per_request` por la longitud de draft.
- **¿Qué cambió EAGLE-3?** Elimina la feature loss y entrena con training-time test.
- **¿Por qué MTP es un buen draft?** Los módulos secuenciales mantienen la cadena causal, como un decoder.