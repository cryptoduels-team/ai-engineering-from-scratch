---
id: attention-variants
title: Attention Variants Compared
code: AV
subtitle: Atención completa, por ventanas, por saltos, BigBird, diferencial y dispersa nativa. Costos, caché KV y código.
hue: 265
sources: phases/07-transformers-deep-dive/12-kv-cache-flash-attention, phases/07-transformers-deep-dive/15-attention-variants, phases/10-llms-from-scratch/16-differential-attention-v2, phases/10-llms-from-scratch/17-native-sparse-attention
source_hash: 2d7b00775e872f21
---

## Cuándo elegir cada variante
type: tips
from: phases/07-transformers-deep-dive/15-attention-variants/docs/en.md, phases/10-llms-from-scratch/16-differential-attention-v2/docs/en.md, phases/10-llms-from-scratch/17-native-sparse-attention/docs/en.md

- **Atención completa**: todas las capas hasta ~16K de contexto, o cuando la calidad de recuperación es primordial.
- **Mezcla SWA + global**: contexto largo sobre 32K. El valor por defecto de 2026 sobre 32K.
- **Atención dispersa por bloques**: kernel propio, patrón propio. Para recuperación y audio.
- **Atención diferencial**: los sumideros de atención molestan, como en RAG de contexto largo y aguja en pajar.
- **DIFF desde el inicio**: un modelo nuevo que apunta a contexto efectivo de 64k+.
- **NSA**: preentrenamiento o continuación del entrenamiento que apunta a contexto 64k+.
- **Ni DIFF ni NSA**: un modelo denso preentrenado, o contexto bajo 16k.

## Variantes lado a lado
type: comparison
from: phases/07-transformers-deep-dive/15-attention-variants/docs/en.md

| Variante | Cómputo | Caché KV | Calidad vs completa |
|---|---|---|---|
| Atención completa | `O(N^2)` | `O(N)` por capa | línea base |
| SWA, ventana 1024 | N por W | `O(W)` por capa | -0.1 ppl, bueno con capas globales |
| Local + dispersa con salto | N por raíz de N | mixto | similar a SWA |
| BigBird, local + global + aleatoria | `O(N)` aprox | mixto | iguala a la completa con contexto 2× |
| Dispersa nativa (DeepSeek-V3.2) | N por fracción activa | `O(N)` | dentro de 0.05 ppl |
| Diferencial | 2 por N al cuadrado | `O(2N)` | -5 a -10% ppl |

## Constructores de máscara
type: annotated-code
lang: python
from: phases/07-transformers-deep-dive/15-attention-variants/code/main.py, phases/07-transformers-deep-dive/15-attention-variants/docs/en.md

```python
def swa_mask(n, window):
    M = [[NEG_INF] * n for _ in range(n)]
    for i in range(n):
        lo = max(0, i - window + 1)  # window >= n permite atención causal completa
        for j in range(lo, i + 1):
            M[i][j] = 0.0  # 0.0 permite atender, NEG_INF enmascara
    return M

def strided_mask(n, window, stride):
    M = swa_mask(n, window)  # primero la ventana local
    for i in range(n):
        for j in range(0, i + 1, stride):
            M[i][j] = 0.0  # un token cada stride posiciones
    return M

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
    return (q_idx - kv_idx < 1024) & (q_idx >= kv_idx)  # ventana causal de 1024

mask = create_block_mask(swa_pattern, B=batch, H=heads, Q_LEN=n, KV_LEN=n)
out = flex_attention(q, k, v, block_mask=mask)  # compila un kernel de Triton
```

## NSA: tres ramas
type: architecture
from: phases/10-llms-from-scratch/17-native-sparse-attention/docs/en.md, phases/10-llms-from-scratch/17-native-sparse-attention/code/main.py

```arch
node | q | 1,2 | Query | una por posición | client
node | cmp | 2,1 | Rama comprimida | medias de bloque, N/l claves | process
node | sel | 2,2 | Rama seleccionada | bloques top-k, k*l claves | process
node | win | 2,3 | Ventana deslizante | últimos W tokens | process
node | kv | 3,2 | Caché KV | tokens granulares | store
node | gate | 4,2 | Compuerta | sigmoide, 3 pesos | model
edge | q | cmp | atender
edge | cmp | sel | top_k_blocks
edge | q | win | atender
edge | kv | sel | cargar bloques
edge | sel | gate | out_sel
edge | cmp | gate | out_cmp
edge | win | gate | out_win
```

## Bucle por bloques de Flash Attention
type: flow
from: phases/07-transformers-deep-dive/12-kv-cache-flash-attention/docs/en.md, phases/07-transformers-deep-dive/12-kv-cache-flash-attention/code/main.py

1. **Bucle externo**: carga un tile de Q, ~128 × 128, en SRAM.
2. **Bucle interno**: carga cada tile de K y de V en SRAM.
3. **SRAM**: calcula `S_tile = Q_tile @ K_tile^T`.
4. **SRAM**: mantiene un `(max, sum)` corrido entre tiles.
5. **SRAM**: reescala la salida anterior por `exp_old` y suma el bloque nuevo.
6. **HBM**: escribe `O_tile` a HBM. Un viaje a HBM por tile.
7. **Resultado**: idéntico bit a bit a la atención estándar, memoria O(N) y no O(N^2).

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
| Parámetros de DIFF V1 y V2 | `compute_param_diff(hidden=4096, n_heads=32, kv_heads=8)` |
| Key de NSA por consulta | `count_nsa(N, l, k, W)` |

## Cifras clave
type: defaults
from: phases/07-transformers-deep-dive/12-kv-cache-flash-attention/docs/en.md, phases/07-transformers-deep-dive/15-attention-variants/docs/en.md, phases/07-transformers-deep-dive/15-attention-variants/code/main.py, phases/10-llms-from-scratch/16-differential-attention-v2/docs/en.md, phases/10-llms-from-scratch/17-native-sparse-attention/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| KV de Llama 3 70B por token por capa | 4096 bytes | 80 capas, 8 KV heads, fp16 |
| KV de Llama 3 70B, contexto 32K | 10 GiB | GQA con 8 KV heads |
| Mezcla de capas de Gemma 3 | 5:1 SWA:global | window=1024 |
| KV de SWA con contexto 128K | 128× | ventana 1024, últimos W tokens |
| KV de la mezcla de Gemma-3 | ~6x | vs atención completa pura |
| `lambda_init` de DIFF | 0.8 | aprendido por cabeza |
| Ventana de NSA | 512 | `l = 64, k = 16` a 64k, 25x |
| NSA a 128k | 3536 keys | reducción 36x |

## Solución de problemas
type: troubleshooting
from: phases/07-transformers-deep-dive/15-attention-variants/docs/en.md, phases/10-llms-from-scratch/16-differential-attention-v2/docs/en.md, phases/10-llms-from-scratch/17-native-sparse-attention/docs/en.md, phases/07-transformers-deep-dive/12-kv-cache-flash-attention/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Un modelo SWA falla en recuperación de largo alcance | Sin capas globales | Intercala capas completas, 5:1 |
| El peso sangra al token 0 | Sumidero de atención del softmax | Atención diferencial |
| Perdido en el medio pasados 32k | El piso de ruido del softmax crece con N | DIFF desde el inicio, o LoRA sobre Q |
| El decode de DIFF V1 más lento que la línea base | La caché de values se carga dos veces | DIFF V2 |
| Entrenamiento tardío inestable sobre 70B | RMSNorm por cabeza de V1 | V2 la elimina |
| NSA sobre un modelo denso preentrenado | No se puede aplicar a posteriori | Continuación del entrenamiento |
| Sin ganancia de NSA bajo 16k | Sobrecarga de las tres ramas | Atención completa |
| La dispersidad en inferencia da una ganancia pequeña | El modelo nunca pasó por ella | Dispersidad entrenada de forma nativa |

## Preguntas y respuestas
type: qa
from: phases/07-transformers-deep-dive/15-attention-variants/docs/en.md, phases/10-llms-from-scratch/16-differential-attention-v2/docs/en.md, phases/10-llms-from-scratch/17-native-sparse-attention/docs/en.md, phases/07-transformers-deep-dive/12-kv-cache-flash-attention/docs/en.md

- **¿Flash Attention recorta cómputo?** No. Esconde la memoria de activaciones. Cada token sigue atendiendo a cada token.
- **¿Por qué NSA es entrenable?** Los gradientes fluyen por los scores de la rama comprimida. `top_k` solo elige bloques a cargar.
- **¿Por qué DIFF ayuda más a 128k?** El piso de ruido crece con el contexto. A 4k es pequeño.
- **¿DIFF V2 es compatible con GQA?** Sí. V2 agrega cabezas Q, no cabezas KV.
- **¿Claves de NSA con 1024 tokens, l 32, k 4, w 128?** 32 + 128 + 128 = 288 keys, 3.5x menos.

## Glosario
type: glossary
span: 2
from: phases/07-transformers-deep-dive/15-attention-variants/docs/en.md, phases/07-transformers-deep-dive/12-kv-cache-flash-attention/docs/en.md, phases/10-llms-from-scratch/17-native-sparse-attention/docs/en.md

- **SWA**: atención de ventana deslizante. Cada consulta atiende a sus últimos W tokens.
- **Campo receptivo**: una pila SWA de L capas con ventana W ve hasta L × W tokens.
- **Sumidero de atención**: las filas suman 1, así que las consultas no informativas ponen peso en la posición 0.
- **NSA**: Native Sparse Attention. Dispersidad de bloques aprendida, bloques en cero saltados en el kernel.
- **DSA**: Deepseek Sparse Attention, el sucesor de NSA.
- **HBM**: High Bandwidth Memory. ~3 TB/s en H100.
- **SRAM**: memoria on-chip por SM. ~30 TB/s.
