---
id: moe-hybrid-architectures
title: Mixture of Experts and Hybrid Architectures
code: MH
subtitle: Routers, experts, aux-loss-free balance, MLA, DeepSeek-V3 counts and Jamba SSM hybrids. Formulas and stdlib calculators.
hue: 168
sources: phases/07-transformers-deep-dive/11-mixture-of-experts, phases/10-llms-from-scratch/14-open-models-architecture-walkthroughs, phases/10-llms-from-scratch/20-deepseek-v3-walkthrough, phases/10-llms-from-scratch/21-jamba-hybrid-ssm-transformer
source_hash: 47145a3c1db1c893
---

## Una capa MoE
type: architecture
from: phases/07-transformers-deep-dive/11-mixture-of-experts/docs/en.md, phases/10-llms-from-scratch/14-open-models-architecture-walkthroughs/docs/en.md

```arch
node | tok | 1,1 | Token hidden state | after attention + norm | client
node | router | 2,1 | Router | one linear layer, scores (N_tokens, E) | process
node | bias | 3,1 | scores + bias | selection only | store
node | topk | 4,1 | Top-k selection | k of E per token | process
node | shared | 1,2 | Shared expert | every token | model
node | e1 | 2,2 | Routed expert | SwiGLU FFN | model
node | e2 | 3,2 | Routed expert | SwiGLU FFN | model
node | sum | 4,2 | Weighted sum | gates from raw scores | process
edge | tok | router |
edge | router | bias |
edge | bias | topk |
edge | topk | e1 |
edge | topk | e2 |
edge | e1 | sum |
edge | e2 | sum |
edge | shared | sum |
```

## Loop de balanceo sin loss auxiliar
type: flow
from: phases/07-transformers-deep-dive/11-mixture-of-experts/code/main.py, phases/07-transformers-deep-dive/11-mixture-of-experts/docs/en.md

1. **Init**: `bias = [0.0] * n_experts`. El uso objetivo es `n_tokens * top_k / n_experts`.
2. **Ruta**: selecciona el top k por `scores + bias`.
3. **Gate**: softmax sobre los scores originales de los expertos elegidos.
4. **Cuenta**: `run_epoch` cuenta cuántas veces dispara cada experto.
5. **Update**: sobre el objetivo, `bias[e] -= gamma`. Bajo el objetivo, `bias[e] += gamma`.
6. **Repite**: la demo usa `gamma=0.15` por 10 iteraciones.
7. **Chequea**: la entropía sube hacia `ln(n_experts)`, el máximo uniforme.

## El router en el código
type: annotated-code
lang: python
from: phases/07-transformers-deep-dive/11-mixture-of-experts/code/main.py

```python
def route(hidden, W_router, top_k, bias):
    E = len(W_router)
    scores = [sum(h * w for h, w in zip(hidden, W_router[e])) for e in range(E)]
    biased = [s + b for s, b in zip(scores, bias)]   # bias moves selection
    top_idx = sorted(range(E), key=lambda i: -biased[i])[:top_k]
    chosen = [scores[i] for i in top_idx]   # original scores, not biased
    m = max(chosen)
    exps = [math.exp(c - m) for c in chosen]
    s = sum(exps)
    gates = [e / s for e in exps]   # softmax gates sum to 1
    return top_idx, gates
```

## Calculadoras en las lecciones
type: task-table
from: phases/07-transformers-deep-dive/11-mixture-of-experts/code/main.py, phases/10-llms-from-scratch/14-open-models-architecture-walkthroughs/code/main.py, phases/10-llms-from-scratch/20-deepseek-v3-walkthrough/code/main.py, phases/10-llms-from-scratch/21-jamba-hybrid-ssm-transformer/code/main.py

| Tarea | Código |
|---|---|
| Report de DeepSeek-V3 | `print_report(name, cfg, ctx=131_072)` |
| Balancea expertos | `update_bias(bias, usage, target, gamma=0.15)` |
| Pontúa el balance de routing | `entropy(counts)` |
| Cuenta cualquier config.json | `analyze(name, config)` |
| Nombra la atención | `attention_scheme(config)` |
| Totales de DeepSeek-V3 | `compute_totals(cfg, ctx=None)` |
| Estado SSM híbrido | `ssm_state_bytes(cfg, bytes_per_elem)` |
| KV cache híbrida | `kv_cache_bytes(cfg, ctx, bytes_per_elem)` |

## Fórmulas
type: concepts
from: phases/07-transformers-deep-dive/11-mixture-of-experts/docs/en.md, phases/10-llms-from-scratch/14-open-models-architecture-walkthroughs/docs/en.md, phases/10-llms-from-scratch/20-deepseek-v3-walkthrough/docs/en.md, phases/10-llms-from-scratch/21-jamba-hybrid-ssm-transformer/docs/en.md

- **Params MoE**: el total es $E \times$ tamaño FFN. Activo por token es $k \times$ tamaño FFN.
- **Sparsity**: activo sobre total. 37/671 ≈ 5.5% para DeepSeek-V3.
- **Fine-grained**: $\binom{256}{8} \approx 400$ billones de sets de expertos por token.
- **KV cache**: `2 * num_layers * num_kv_heads * head_dim * max_seq_len * bytes_per_element`
- **Cache MLA**: `num_layers * kv_lora_rank * max_seq_len * bytes_per_element`
- **SSM**: $h_t = A h_{t-1} + B x_t$, $y_t = C h_t$. La memoria es constante por token.
- **Ancho SwiGLU**: `ff_dim = (2/3) * 4 * hidden = 8/3 * hidden`
- **Mezcla Jamba**: `l = 8` es 1 atención por cada 7 Mamba. `e = 2` es MoE en capas alternas.

## Config de DeepSeek-V3
type: annotated-code
lang: text
from: phases/10-llms-from-scratch/20-deepseek-v3-walkthrough/docs/en.md

```text
hidden_size: 7168              # embedding dimension
intermediate_size: 18432       # dense MLP, first 3 layers
moe_intermediate_size: 2048    # each expert MLP
num_hidden_layers: 61          # 3 dense + 58 MoE
first_k_dense_layers: 3        # dense MLP for stability
num_attention_heads: 128       # query heads
kv_lora_rank: 512              # MLA latent per token per layer
num_experts: 256               # routed experts per block
num_experts_per_tok: 8         # top-8 routing
shared_experts: 1              # always-on dense floor
mtp_module: 1                  # predicts t+2, 14B params
```

## Modelos, lado a lado
type: comparison
from: phases/07-transformers-deep-dive/11-mixture-of-experts/docs/en.md, phases/10-llms-from-scratch/14-open-models-architecture-walkthroughs/docs/en.md, phases/10-llms-from-scratch/20-deepseek-v3-walkthrough/docs/en.md, phases/10-llms-from-scratch/21-jamba-hybrid-ssm-transformer/docs/en.md

| Factor | Llama 3 70B | Mixtral 8x7B | DeepSeek V3 | Jamba |
|---|---|---|---|---|
| Familia | Transformer denso | Transformer MoE | Transformer MoE | Mamba + atención + MoE |
| Total / activo | 70B / 70B | 47B / 13B | 671B / 37B | 52B / 12B |
| Expertos | Ninguno | 8 expertos, top-2 | 256 + 1 compartido, top-8 | MoE en capas alternas |
| Atención | GQA (64/8) | GQA | MLA | 1 por cada 7 capas Mamba |
| Contexto | 128k | 32k | 128k | 256k en una GPU de 80GB |

## Números de memoria
type: concepts
from: phases/07-transformers-deep-dive/11-mixture-of-experts/docs/en.md, phases/10-llms-from-scratch/14-open-models-architecture-walkthroughs/docs/en.md, phases/10-llms-from-scratch/20-deepseek-v3-walkthrough/docs/en.md, phases/10-llms-from-scratch/21-jamba-hybrid-ssm-transformer/docs/en.md

- **Llama 3 8B a 128k**: KV cache 17.2 GB. Los pesos BF16 son 16 GB.
- **DeepSeek-V3 a 128k**: cache MLA 7.6 GB. Un baseline GQA paga 30.5 GB.
- **32 capas a 256k**: MHA completa 128 GB. Jamba 1:7 cachea solo 4 capas de atención, 16 GB.
- **Estado SSM de Jamba**: 3.7 MB total. No crece con la longitud de secuencia.
- **671B en fp16**: ~1.3 TB de VRAM. Todos los expertos quedan en la GPU.
- **Módulo MTP**: 14B encima de 671B. Overhead 2.1%.

## Valores por defecto de la calculadora
type: defaults
from: phases/10-llms-from-scratch/14-open-models-architecture-walkthroughs/code/main.py, phases/10-llms-from-scratch/14-open-models-architecture-walkthroughs/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `kv_lora_rank` | 512 | Latent MLA cuando el config lo omite |
| `activation` | gelu | `swiglu` y `geglu` agregan una matriz gate |
| `norms_per_layer` | 2 | RMSNorm `h` cada una, LayerNorm `2 * h` |
| `head_dim` | hidden_size / num_attention_heads | Gemma 2 9B fija 256 |
| `layer_types` | full_attention | Cada capa cachea el contexto completo |
| `rope_theta` | 10k | Llama 3 lo escala a 500k |

## Solución de problemas
type: troubleshooting
from: phases/07-transformers-deep-dive/11-mixture-of-experts/docs/en.md, phases/10-llms-from-scratch/14-open-models-architecture-walkthroughs/docs/en.md, phases/10-llms-from-scratch/21-jamba-hybrid-ssm-transformer/docs/en.md, phases/10-llms-from-scratch/20-deepseek-v3-walkthrough/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| 90% de los tokens van a un experto | Desbalance del router | Bias por experto, actualizado fuera del loss |
| La calidad cae bajo carga | El overflow de capacidad tira tokens | Usa balanceo por bias, no token dropping |
| El loss de la tarea principal empeora | Loss auxiliar de load-balancing | Usa el esquema sin loss auxiliar |
| El bias dirije las predicciones | Gates calculados desde scores con bias | Gatea con los `scores` crudos |
| Latencia alta con muchas GPUs | Tráfico all-to-all de expertos | Evita MoE para serving crítico en latencia |
| La KV cache es más grande que los pesos | MHA completa en contexto largo | Usa GQA o MLA |
| El híbrido falla en retrieval in-context | Muy poca atención, 1:15 | Usa 1:7 o 1:8 |
| El conteo de params no alcanza 525M | El LM head untied no se contó | Lee `tie_word_embeddings` |

## Usa cada diseño cuando
type: tips
from: phases/07-transformers-deep-dive/11-mixture-of-experts/docs/en.md, phases/10-llms-from-scratch/21-jamba-hybrid-ssm-transformer/docs/en.md, phases/10-llms-from-scratch/14-open-models-architecture-walkthroughs/docs/en.md

- Usa MoE para calidad frontier con menor costo de inferencia por token.
- Usa MoE cuando tengas la VRAM y la infraestructura expert-parallel.
- No uses MoE en el edge, para serving de un usuario crítico en latencia, o bajo 7B.
- Usa un híbrido en contexto 64k+ o en un presupuesto de memoria de GPU única.
- No uses un híbrido bajo 16k de contexto o para atención everywhere-to-everywhere.
- Usa GQA o MLA sobre ~13B parámetros.
- Lee primero el ratio de capas full a sliding en una config de sliding-window.

## Abreviaturas
type: glossary
from: phases/07-transformers-deep-dive/11-mixture-of-experts/docs/en.md, phases/10-llms-from-scratch/14-open-models-architecture-walkthroughs/docs/en.md, phases/10-llms-from-scratch/20-deepseek-v3-walkthrough/docs/en.md, phases/10-llms-from-scratch/21-jamba-hybrid-ssm-transformer/docs/en.md

- **MoE**: Mixture of Experts. N MLPs por bloque, un router elige top-k por token.
- **GQA**: Grouped-Query Attention. G grupos de Q heads comparten un K y un V.
- **MQA**: Multi-Query Attention. Un K y un V para todos los heads.
- **MLA**: Multi-Head Latent Attention. K y V en un latent low-rank compartido.
- **MTP**: Multi-Token Prediction. Predice $t+2$, un draft especulativo gratis.
- **SSM**: State space model. Una recurrencia con estado de tamaño fijo.
- **MIMO**: Multi-input multi-output. Proyecciones matriciales de Mamba-3.

## Preguntas
type: qa
from: phases/07-transformers-deep-dive/11-mixture-of-experts/docs/en.md, phases/10-llms-from-scratch/20-deepseek-v3-walkthrough/docs/en.md, phases/10-llms-from-scratch/21-jamba-hybrid-ssm-transformer/docs/en.md

- **¿Por qué el bias toca solo la selección?** Corrige la carga sin dirijir las predicciones.
- **¿Qué hacen los expertos compartidos?** Capturan conocimiento común. Los ruteados se especializan.
- **¿Por qué las primeras 3 capas de V3 son densas?** Las capas tempranas saltan el router por estabilidad.
- **¿Por qué 1:7 en Jamba?** La atención hace recall exacto. Mamba hace el grueso barato.
- **¿Qué gana a escala de billones?** Transformer puro + MLA + MoE, estilo DeepSeek-V3.