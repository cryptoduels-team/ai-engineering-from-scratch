---
id: transformers-attention
title: Transformers and Attention
code: TA
subtitle: Calcula y enmascara la atención, separa cabezas, añade posiciones y apila bloques con PyTorch y NumPy.
hue: 12
sources: phases/07-transformers-deep-dive/02-self-attention-from-scratch, phases/07-transformers-deep-dive/03-multi-head-attention, phases/07-transformers-deep-dive/04-positional-encoding, phases/07-transformers-deep-dive/05-full-transformer, phases/07-transformers-deep-dive/07-gpt-causal-language-modeling, phases/07-transformers-deep-dive/12-kv-cache-flash-attention, phases/07-transformers-deep-dive/13-scaling-laws, phases/07-transformers-deep-dive/14-build-a-transformer-capstone, phases/05-nlp-foundations-to-advanced/10-attention-mechanism, phases/19-capstone-projects/32-token-positional-embeddings, phases/19-capstone-projects/33-multihead-self-attention, phases/19-capstone-projects/34-transformer-block, phases/19-capstone-projects/35-gpt-model-assembly, phases/10-llms-from-scratch/04-pre-training-mini-gpt
source_hash: 06904d9e0a23754d
---

## Bloque decodificador pre-LN
type: architecture
from: phases/19-capstone-projects/34-transformer-block/docs/en.md, phases/19-capstone-projects/34-transformer-block/code/main.py, phases/19-capstone-projects/35-gpt-model-assembly/docs/en.md

```arch
node | in | 1,1 | Embedding inicial | token + posición, B, T, D
node | ln1 | 2,1 | LayerNorm 1 |
node | mha | 2,2 | Atención causal multicabeza | Q, K, V y máscara
node | r1 | 1,2 | Suma residual | x + attn(ln1(x))
node | ln2 | 1,3 | LayerNorm 2 |
node | mlp | 2,3 | MLP por posición | D a 4D a D
node | r2 | 2,4 | Suma residual | x + mlp(ln2(x))
node | out | 1,4 | LayerNorm final y salida | logits B, T, 50257
edge | in | ln1 |
edge | ln1 | mha |
edge | mha | r1 |
edge | r1 | ln2 |
edge | ln2 | mlp |
edge | mlp | r2 |
edge | r2 | out | x 12
```

## Cálculo de la atención
type: flow
from: phases/19-capstone-projects/33-multihead-self-attention/docs/en.md, phases/19-capstone-projects/33-multihead-self-attention/code/main.py

1. **qkv_proj**: una capa lineal mapea `(B, T, D)` a `(B, T, 3 * D)`.
2. **Dividir**: separa en Q, K, V y luego reordena a `(B, H, T, d_head)`.
3. **Puntuaciones**: `q @ k.transpose(-2, -1)` da `(B, H, T, T)`.
4. **Escalar**: divide las puntuaciones por `sqrt(d_head)`.
5. **Máscara y softmax**: las entradas futuras reciben `-inf` y luego softmax sobre las claves.
6. **Suma ponderada**: `weights @ V` y luego une las cabezas a `(B, T, D)`.
7. **out_proj**: una capa lineal `(D, D)` mezcla las cabezas.

## Dimensiones
type: command-table
from: phases/19-capstone-projects/32-token-positional-embeddings/docs/en.md, phases/19-capstone-projects/33-multihead-self-attention/docs/en.md, phases/19-capstone-projects/35-gpt-model-assembly/docs/en.md, phases/05-nlp-foundations-to-advanced/10-attention-mechanism/docs/en.md

| Tensor | Forma |
|---|---|
| Ids de token | `(B, T)`, int64 |
| Matriz de embedding de tokens | `(V, D)` |
| Entrada a la atención | `(B, T, D)` |
| Salida de la proyección QKV | `(B, T, 3 * D)` |
| Q, K, V por cabeza | `(B, H, T, d_head)`, `d_head = D // H` |
| Puntuaciones y pesos | `(B, H, T, T)` |
| Logits | `(B, T, 50257)` para GPT-2 small |
| Pesos de atención cruzada | `(batch, T_dec, T_enc)` |

## Fórmulas clave
type: concepts
from: phases/07-transformers-deep-dive/02-self-attention-from-scratch/docs/en.md, phases/07-transformers-deep-dive/03-multi-head-attention/docs/en.md, phases/07-transformers-deep-dive/04-positional-encoding/docs/en.md, phases/07-transformers-deep-dive/07-gpt-causal-language-modeling/docs/en.md, phases/10-llms-from-scratch/04-pre-training-mini-gpt/docs/en.md

- **Atención**: $\text{Attention}(Q, K, V) = \mathop{\mathrm{softmax}}\left( \frac{Q K^T}{\sqrt{d_k}} \right) V$
- **Ancho de cabeza**: $d_{\text{head}} = d_{\text{model}} / n_{\text{heads}}$
- **Máscara causal**: $M_{ij} = \begin{cases} 0 & \text{si } j \le i \\ -\infty & \text{si } j > i \end{cases}$
- **Sinusoidal par**: $PE_{(pos, 2i)} = \sin\left(pos / 10000^{2i / d_{\text{model}}}\right)$
- **Sinusoidal impar**: $PE_{(pos, 2i+1)} = \cos\left(pos / 10000^{2i / d_{\text{model}}}\right)$
- **Ángulo RoPE**: $\theta_i = \text{base}^{-2i / d_{\text{head}}}$. La puntuación depende de $(m - n)$.
- **ALiBi**: $\text{attn\_score}[i, j] = \frac{q_i \cdot k_j}{\sqrt{d}} - m_h \cdot |i - j|$
- **Softmax estable**: $\mathop{\mathrm{softmax}}(x - c) = \mathop{\mathrm{softmax}}(x)$

## Tareas en código
type: task-table
from: phases/19-capstone-projects/33-multihead-self-attention/code/main.py, phases/19-capstone-projects/32-token-positional-embeddings/code/main.py, phases/07-transformers-deep-dive/03-multi-head-attention/docs/en.md, phases/07-transformers-deep-dive/04-positional-encoding/docs/en.md, phases/19-capstone-projects/35-gpt-model-assembly/code/main.py

| Tarea | Código |
|---|---|
| Aplicar la máscara causal | `scores.masked_fill(mask_slice == 0, float("-inf"))` |
| Softmax sobre claves | `F.softmax(scores, dim=-1)` |
| Unir las cabezas | `x.transpose(1, 2).contiguous().view(b, t, h * dh)` |
| Añadir posiciones | `x = tok + pos.unsqueeze(0)` |
| Rellenar la tabla sinusoidal | `pe[:, 0::2] = torch.sin(angle)` |
| Rotar Q y K | `apply_rope(x, pos, base=10000)` |
| Kernel fusionado con GQA | `scaled_dot_product_attention(q, k, v, is_causal=True, enable_gqa=True)` |
| Amarre de la cabeza LM | `self.lm_head.weight = self.tok_embed.weight` |

## Paso hacia delante de MultiHeadSelfAttention
type: annotated-code
lang: python
from: phases/19-capstone-projects/33-multihead-self-attention/code/main.py

```python
self.qkv_proj = nn.Linear(d_model, 3 * d_model, bias=True)  # Q, K y V en un producto matricial
causal_mask = torch.tril(torch.ones(max_context_length, max_context_length))
self.register_buffer("causal_mask", causal_mask, persistent=False)  # sin gradiente
qkv = self.qkv_proj(x)                          # (B, T, 3D)
q, k, v = qkv.chunk(3, dim=-1)                  # tres vistas (B, T, D)
q = self._split_heads(q)                        # (B, H, T, d_head)
k = self._split_heads(k)
v = self._split_heads(v)
scores = torch.matmul(q, k.transpose(-2, -1)) / math.sqrt(self.d_head)
mask_slice = self.causal_mask[:t, :t]           # esquina superior izquierda (T, T)
scores = scores.masked_fill(mask_slice == 0, float("-inf"))
weights = F.softmax(scores, dim=-1)             # cada fila suma 1
context = self._merge_heads(torch.matmul(weights, v))  # (B, T, D)
out = self.out_proj(context)                    # combina las cabezas
```

## Valores por defecto y números
type: defaults
from: phases/07-transformers-deep-dive/04-positional-encoding/docs/en.md, phases/19-capstone-projects/34-transformer-block/code/main.py, phases/07-transformers-deep-dive/03-multi-head-attention/docs/en.md, phases/19-capstone-projects/35-gpt-model-assembly/code/main.py, phases/19-capstone-projects/35-gpt-model-assembly/docs/en.md, phases/07-transformers-deep-dive/12-kv-cache-flash-attention/docs/en.md, phases/07-transformers-deep-dive/13-scaling-laws/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Base sinusoidal y RoPE | 10000 | sube la base de RoPE para contexto más largo |
| mlp_expansion | 4 | el MLP va de D a 4D a D |
| d_head | 64 | 64 o 128 en producción |
| Init std | 0.02 | pesos de Linear y Embedding |
| Escala de proyección residual | 1 / sqrt(2 * num_layers) | out_proj y fc2 |
| `d_model` de GPT-2 small | 768 | 12 cabezas, 12 capas, unos 124M |
| Bytes KV por token por capa | `2 * n_kv_heads * d_head * dtype_size` | todas las cabezas KV, K y V |
| Ratio óptimo de cómputo | 20 | tokens por parámetro |

## Solución de problemas
type: troubleshooting
from: phases/19-capstone-projects/33-multihead-self-attention/code/main.py, phases/19-capstone-projects/33-multihead-self-attention/docs/en.md, phases/19-capstone-projects/34-transformer-block/docs/en.md, phases/19-capstone-projects/35-gpt-model-assembly/docs/en.md, phases/10-llms-from-scratch/04-pre-training-mini-gpt/docs/en.md, phases/05-nlp-foundations-to-advanced/10-attention-mechanism/docs/en.md, phases/07-transformers-deep-dive/04-positional-encoding/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `ValueError` en d_model y n_heads | D no es divisible por H | elige un H que divida D |
| `seq_len` excede max_context_length | T es mayor que la máscara | recorta a los últimos context_length tokens |
| El modelo trampa en el siguiente token | falta máscara causal | cubre el triángulo superior con `-inf` |
| Softmax da `inf` | `exp` de un número grande | resta antes el máximo de la fila |
| El aprendizaje se estanca | puntuaciones sin escalar | divide por `sqrt(d_head)` |
| Una pila profunda diverge | post-LN en la vía residual | usa pre-LN |
| Amarre de pesos que no ahorra nada | pesos copiados, no compartidos | asigna el mismo parámetro |
| Salida mala pasado el largo entrenado | las posiciones no extrapolan | usa RoPE con escalado de base |

## Abreviaturas
type: glossary
from: phases/07-transformers-deep-dive/03-multi-head-attention/docs/en.md, phases/07-transformers-deep-dive/04-positional-encoding/docs/en.md, phases/07-transformers-deep-dive/05-full-transformer/docs/en.md, phases/07-transformers-deep-dive/12-kv-cache-flash-attention/docs/en.md

- **Atención multicabeza (MHA)**: N cabezas de consulta, N cabezas de K/V.
- **MQA**: Multi-Query Attention. Una proyección K/V compartida.
- **GQA**: Grouped-Query Attention. Menos cabezas de K/V, repetidas para igualar a Q.
- **MLA**: Multi-head Latent Attention. K y V en un latente de bajo rango.
- **RoPE**: Rotary Position Embeddings. Rota Q y K por posición.
- **ALiBi**: Attention with Linear Biases. Penalización de distancia sobre las puntuaciones.
- **RMSNorm**: LayerNorm sin la media.
- **Caché KV**: K y V guardados de cada token del prefijo.

## Preguntas
type: qa
from: phases/07-transformers-deep-dive/02-self-attention-from-scratch/docs/en.md, phases/07-transformers-deep-dive/07-gpt-causal-language-modeling/docs/en.md, phases/07-transformers-deep-dive/04-positional-encoding/docs/en.md, phases/07-transformers-deep-dive/03-multi-head-attention/docs/en.md, phases/07-transformers-deep-dive/12-kv-cache-flash-attention/docs/en.md

- **¿Por qué dividir por sqrt(d_k)?** Los productos escalares grandes saturan el softmax y los gradientes se desvanecen.
- **¿Por qué -inf en la máscara?** exp(-inf) = 0, así que las posiciones futuras reciben peso cero.
- **¿Por qué añadir posiciones?** La atención sola es invariante a permutaciones.
- **¿Por qué GQA?** Corta la memoria de la caché KV en N/G con calidad casi completa.
- **¿Flash Attention es aproximada?** No. Un (max, sum) en marcha la mantiene exacta.

## Consejos
type: tips
from: phases/19-capstone-projects/33-multihead-self-attention/docs/en.md, phases/19-capstone-projects/33-multihead-self-attention/code/tests/test_attention.py, phases/19-capstone-projects/34-transformer-block/docs/en.md, phases/19-capstone-projects/35-gpt-model-assembly/docs/en.md, phases/05-nlp-foundations-to-advanced/10-attention-mechanism/docs/en.md

- Prueba que las filas de pesos sumen 1.
- Prueba que los tokens futuros no cambien las salidas pasadas.
- Espera una pérdida cerca de log(V) en una inicialización aleatoria.
- Cuenta parámetros contra el modelo de referencia.
- Pon dropout tras el softmax y tras la segunda capa lineal del MLP.
- No uses los pesos de atención como prueba de razonamiento.
