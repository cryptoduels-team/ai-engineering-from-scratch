---
id: attention-variants
title: Attention Variants Compared
code: AV
subtitle: Full, sliding window, strided, BigBird, differential and native sparse attention. Cost, KV cache, code, fixes.
hue: 265
sources: phases/07-transformers-deep-dive/12-kv-cache-flash-attention, phases/07-transformers-deep-dive/15-attention-variants, phases/10-llms-from-scratch/16-differential-attention-v2, phases/10-llms-from-scratch/17-native-sparse-attention
source_hash: 2d7b00775e872f21
---

## Variantes lado a lado
type: comparison
from: phases/07-transformers-deep-dive/15-attention-variants/docs/en.md

| Variant | Compute | KV cache | Calidad vs full |
|---|---|---|---|
| Full attention | `O(N^2)` | `O(N)` por capa | baseline |
| SWA, ventana 1024 | N por W | `O(W)` por capa | -0.1 ppl, bueno con capas global |
| Local + sparse strided | N por raíz de N | mixto | similar a SWA |
| BigBird, local + global + random | `O(N)` aprox | mixto | iguala a full con contexto 2× |
| Native Sparse (DeepSeek-V3.2) | N por fracción activa | `O(N)` | dentro de 0.05 ppl |
| Differential | 2 por N al cuadrado | `O(2N)` | -5 a -10% ppl |

## Cuándo usar X
type: tips
from: phases/07-transformers-deep-dive/15-attention-variants/docs/en.md, phases/10-llms-from-scratch/16-differential-attention-v2/docs/en.md, phases/10-llms-from-scratch/17-native-sparse-attention/docs/en.md

- **Full attention**: todas las capas hasta ~16K de contexto, o cuando la calidad de retrieval es primordial.
- **Mix SWA + global**: contexto largo sobre 32K. El default de 2026 sobre 32K.
- **Sparse block attention**: kernel propio, patrón propio. Para retrieval y audio.
- **Differential attention**: los attention sinks molestan, como en RAG de contexto largo y needle-in-haystack.
- **DIFF desde el inicio**: un modelo nuevo que apunta a contexto efectivo de 64k+.
- **NSA**: pre-entrenamiento o entrenamiento continued que apunta a contexto 64k+.
- **Ni DIFF ni NSA**: un modelo denso pre-entrenado, o contexto bajo 16k.

## Constructores de máscara
type: annotated-code
lang: python
from: phases/07-transformers-deep-dive/15-attention-variants/code/main.py, phases/07-transformers-deep-dive/15-attention-variants/docs/en.md

```python
def swa_mask(n, window):
    M = [[NEG_INF] * n for _ in range(n)]
    for i in range(n):
        lo = max(0, i - window + 1)  # window >= n gives full causal
        for j in range(lo, i + 1):
            M[i][j] = 0.0  # 0.0 attends, NEG_INF masks
    return M

def strided_mask(n, window, stride):  # local window, then:
        for j in range(0, i + 1, stride):
            M[i][j] = 0.0  # every stride-th token back to 0

render(swa_mask(8, window=4), "sliding window (W=4)")
render(strided_mask(8, window=2, stride=3), "local (W=2) + strided (stride=3)")
```

## SWA con FlexAttention
type: annotated-code
lang: python
from: phases/07-transformers-deep-dive/15-attention-variants/docs/en.md

```python
from torch.nn.attention.flex_attention import flex_attention, create_block_mask

def swa_pattern(b, h, q_idx, kv_idx):
    return (q_idx - kv_idx < 1024) & (q_idx >= kv_idx)  # window 1024, causal

mask = create_block_mask(swa_pattern, B=batch, H=heads, Q_LEN=n, KV_LEN=n)
out = flex_attention(q, k, v, block_mask=mask)  # compiles to a Triton kernel
```

## NSA: tres ramas
type: architecture
from: phases/10-llms-from-scratch/17-native-sparse-attention/docs/en.md, phases/10-llms-from-scratch/17-native-sparse-attention/code/main.py

```arch
node | q | 1,2 | Query | one per position | client
node | cmp | 2,1 | Compressed branch | block means, N/l keys | process
node | sel | 2,2 | Selected branch | top-k blocks, k*l keys | process
node | win | 2,3 | Sliding window | last W tokens | process
node | kv | 3,2 | KV cache | fine-grained tokens | store
node | gate | 4,2 | Gate | sigmoid, 3 weights | model
edge | q | cmp | attend
edge | cmp | sel | top_k_blocks
edge | q | win | attend
edge | kv | sel | load blocks
edge | sel | gate | out_sel
edge | cmp | gate | out_cmp
edge | win | gate | out_win
```

## Loop de tiles de Flash Attention
type: flow
from: phases/07-transformers-deep-dive/12-kv-cache-flash-attention/docs/en.md, phases/07-transformers-deep-dive/12-kv-cache-flash-attention/code/main.py

1. **Loop externo**: carga un tile de Q, ~128 × 128, en SRAM.
2. **Loop interno**: carga cada tile de K y de V en SRAM.
3. **SRAM**: calcula `S_tile = Q_tile @ K_tile^T`.
4. **SRAM**: mantiene un `(max, sum)` corrido entre tiles.
5. **SRAM**: reescala el output viejo por `exp_old` y suma el bloque nuevo.
6. **HBM**: escribe `O_tile` a HBM. Un viaje a HBM por tile.
7. **Resultado**: bit-idéntico a la attention estándar, memoria O(N) y no O(N^2).

## Tareas en código
type: task-table
from: phases/07-transformers-deep-dive/15-attention-variants/code/main.py, phases/07-transformers-deep-dive/12-kv-cache-flash-attention/code/main.py, phases/10-llms-from-scratch/16-differential-attention-v2/code/main.py, phases/10-llms-from-scratch/17-native-sparse-attention/code/main.py

| Tarea | Código |
|---|---|
| Máscara causal SWA | `swa_mask(n, window)` |
| Máscara local más strided | `strided_mask(n, window, stride)` |
| Cuenta celdas atendidas | `count_nonmasked(M)` |
| Bytes del KV cache | `kv_cache_bytes(N, n_layers, n_heads_kv, d_head, dtype=2)` |
| Softmax estilo flash | `tiled_softmax_dot(q, Ks, Vs, tile=4)` |
| Signal to noise de una fila | `snr(weights_row, signal_pos)` |
| Params de DIFF V1 y V2 | `compute_param_diff(hidden=4096, n_heads=32, kv_heads=8)` |
| Keys de NSA por query | `count_nsa(N, l, k, W)` |

## Números para conocer
type: defaults
from: phases/07-transformers-deep-dive/12-kv-cache-flash-attention/docs/en.md, phases/07-transformers-deep-dive/15-attention-variants/docs/en.md, phases/07-transformers-deep-dive/15-attention-variants/code/main.py, phases/10-llms-from-scratch/16-differential-attention-v2/docs/en.md, phases/10-llms-from-scratch/17-native-sparse-attention/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| KV de Llama 3 70B por token por capa | 4096 bytes | 80 capas, 8 KV heads, fp16 |
| KV de Llama 3 70B, contexto 32K | 10 GiB | GQA con 8 KV heads |
| Mix de capas de Gemma 3 | 5:1 SWA:global | window=1024 |
| KV de SWA con contexto 128K | 128× | ventana 1024, últimos W tokens |
| KV del mix de Gemma-3 | ~6x | vs full attention puro |
| `lambda_init` de DIFF | 0.8 | aprendido por head |
| Ventana `W` de NSA | 512 | `l = 64, k = 16` a 64k, 25x |
| NSA a 128k | 3536 keys | reducción 36x |

## Solución de problemas
type: troubleshooting
from: phases/07-transformers-deep-dive/15-attention-variants/docs/en.md, phases/10-llms-from-scratch/16-differential-attention-v2/docs/en.md, phases/10-llms-from-scratch/17-native-sparse-attention/docs/en.md, phases/07-transformers-deep-dive/12-kv-cache-flash-attention/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Un modelo SWA falla en retrieval de largo alcance | Sin capas global | Intercala capas full, 5:1 |
| El peso sangra al token 0 | Attention sink del softmax | Differential attention |
| Perdido en el medio pasados 32k | El piso de ruido del softmax crece con N | DIFF desde el inicio, o LoRA sobre Q |
| El decode de DIFF V1 más lento que el baseline | El value cache se carga dos veces | DIFF V2 |
| Training tardío inestable sobre 70B | RMSNorm por head de V1 | V2 la elimina |
| NSA sobre un modelo denso pre-entrenado | No se puede retrofit | Entrenamiento continued |
| Sin ganancia de NSA bajo 16k | Overhead de las tres ramas | Full attention |
| La sparsidad en inference da speedup pequeño | El modelo nunca pasó por ella | Sparsidad entrenada nativamente |

## Preguntas y respuestas
type: qa
from: phases/07-transformers-deep-dive/15-attention-variants/docs/en.md, phases/10-llms-from-scratch/16-differential-attention-v2/docs/en.md, phases/10-llms-from-scratch/17-native-sparse-attention/docs/en.md, phases/07-transformers-deep-dive/12-kv-cache-flash-attention/docs/en.md

- **¿Flash Attention recorta compute?** No. Esconde la memoria de activaciones. Cada token sigue atendiendo a cada token.
- **¿Por qué NSA es entrenable?** Los gradientes fluyen por los scores de la rama comprimida. `top_k` solo elige bloques a cargar.
- **¿Por qué DIFF ayuda más a 128k?** El piso de ruido crece con el contexto. A 4k es pequeño.
- **¿DIFF V2 es compatible con GQA?** Sí. V2 agrega Q heads, no KV heads.
- **¿Keys de NSA con 1024 tokens, l 32, k 4, w 128?** 32 + 128 + 128 = 288 keys, 3.5x menos.

## Glosario
type: glossary
span: 2
from: phases/07-transformers-deep-dive/15-attention-variants/docs/en.md, phases/07-transformers-deep-dive/12-kv-cache-flash-attention/docs/en.md, phases/10-llms-from-scratch/17-native-sparse-attention/docs/en.md

- **SWA**: sliding window attention. Cada query atiende a sus últimos W tokens.
- **Receptive field**: un stack SWA de L capas con ventana W ve hasta L × W tokens.
- **Attention sink**: las filas suman 1, así que queries no informativas ponen peso en la posición 0.
- **NSA**: Native Sparse Attention. Sparsidad de bloques aprendida, bloques en cero saltados en el kernel.
- **DSA**: Deepseek Sparse Attention, el sucesor de NSA.
- **HBM**: High Bandwidth Memory. ~3 TB/s en H100.
- **SRAM**: memoria on-chip por SM. ~30 TB/s.