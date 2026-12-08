---
id: tokenization
title: Tokenization and BPE
code: TB
subtitle: Train, encode and decode a byte-level BPE tokenizer, then slice the id stream into training windows.
hue: 45
sources: phases/05-nlp-foundations-to-advanced/19-subword-tokenization, phases/10-llms-from-scratch/01-tokenizers, phases/10-llms-from-scratch/02-building-a-tokenizer, phases/19-capstone-projects/30-bpe-tokenizer-from-scratch, phases/19-capstone-projects/31-tokenized-dataset-sliding-window
source_hash: 61eb8b567821c32e
---

## Tareas
type: task-table
from: phases/19-capstone-projects/30-bpe-tokenizer-from-scratch/code/main.py, phases/10-llms-from-scratch/01-tokenizers/docs/en.md, phases/10-llms-from-scratch/02-building-a-tokenizer/docs/en.md, phases/05-nlp-foundations-to-advanced/19-subword-tokenization/docs/en.md

| Tarea | Código |
|---|---|
| Entrenar BPE byte-level | `train(tokenizer, <corpus>, target_vocab_size=320)` |
| Codificar con special tokens | `encode(tokenizer, text, allow_special=True)` |
| Decodificar ids a texto | `decode(tokenizer, ids)` |
| Normalizar Unicode primero | `unicodedata.normalize("NFKC", text)` |
| Codificar con tiktoken | `enc = tiktoken.get_encoding("cl100k_base")` y luego `enc.encode(text)` |
| Entrenar con HF tokenizers | `tokenizer.train(["corpus.txt"], trainer)` |
| Entrenar SentencePiece | `spm.SentencePieceTrainer.train(input="corpus.txt", vocab_size=8000)` |
| Cargar el tokenizer de un modelo | `AutoTokenizer.from_pretrained("meta-llama/Llama-3.1-8B")` |

## Tokenizer y pipeline de datos
type: architecture
from: phases/10-llms-from-scratch/02-building-a-tokenizer/docs/en.md, phases/19-capstone-projects/31-tokenized-dataset-sliding-window/docs/en.md

```arch
node | raw | 1,1 | Raw Text |
node | norm | 2,1 | Normalize | NFKC
node | pre | 3,1 | Pre-Tokenize | split into chunks
node | bpe | 4,1 | BPE Merge | merge table
node | spec | 4,2 | Special Tokens | fixed IDs
node | ids | 3,2 | Token IDs | flat list of ids
node | ds | 2,2 | PyTorch Dataset | windows of T+1 ids
node | dl | 1,2 | DataLoader | seeded shuffle, B x T
edge | raw | norm |
edge | norm | pre |
edge | pre | bpe |
edge | bpe | spec |
edge | spec | ids |
edge | ids | ds | slice
edge | ds | dl | batch
```

## Entrenar merges de BPE
type: annotated-code
lang: python
from: phases/19-capstone-projects/30-bpe-tokenizer-from-scratch/code/main.py

```python
tokenizer.initialize(specials)                 # 256 bytes, then specials
units = _build_initial_units(corpus)           # byte tuple -> word count
while tokenizer.vocab_size < target_vocab_size:
    pairs = _count_pairs(units)                # weighted by word count
    max_count = max(pairs.values())
    candidates = sorted(p for p, c in pairs.items() if c == max_count)
    best = candidates[0]                       # tie break on the pair
    if pairs[best] < 2:
        break                                  # no pair repeats
    new_id = tokenizer._add_token(
        tokenizer.vocab[best[0]] + tokenizer.vocab[best[1]]
    )                                          # next free id
    tokenizer.merges[best] = new_id            # order is the rank
    units = _apply_merge_to_corpus(units, best, new_id)
```

## Codificar texto nuevo
type: flow
from: phases/19-capstone-projects/30-bpe-tokenizer-from-scratch/docs/en.md, phases/19-capstone-projects/30-bpe-tokenizer-from-scratch/code/main.py

1. **Specials**: con `allow_special=True`, los strings especiales literales reciben ids reservados.
2. **Pre-tokenizar**: `_pretokenize` parte el texto en espacios y trozos de palabra.
3. **Bytes**: cada chunk se convierte en sus ids de bytes UTF-8.
4. **Rank**: encuentra el merge de menor rank que aplica al chunk.
5. **Merge**: reemplaza ese par por su id fusionado.
6. **Repetir**: para cuando ningún merge de la tabla aplica.
7. **Unir**: concatena los ids de todos los chunks en orden.

## Dataset con ventana deslizante
type: annotated-code
lang: python
from: phases/19-capstone-projects/31-tokenized-dataset-sliding-window/code/main.py

```python
usable = num_ids - (context_length + 1)        # count_windows
return 1 + usable // stride                    # 0 when usable < 0
start = index * self.stride                    # __getitem__
end = start + self.context_length + 1          # T+1 ids
window = self.ids[start:end]
return window[:-1].clone(), window[1:].clone()  # input, target
generator = torch.Generator()
generator.manual_seed(base_seed + epoch)       # same order on rerun
inputs, targets = next(iter(loader))           # (B, T) and (B, T)
```

## Algoritmos y fórmulas
type: concepts
from: phases/10-llms-from-scratch/01-tokenizers/docs/en.md, phases/05-nlp-foundations-to-advanced/19-subword-tokenization/docs/en.md, phases/19-capstone-projects/31-tokenized-dataset-sliding-window/docs/en.md

- **BPE**: fusiona el par adyacente más frecuente hasta el tamaño de vocabulario objetivo.
- **BPE byte-level**: vocabulario base de exactamente 256 bytes. Sin token desconocido.
- **WordPiece**: fusiona por `count(AB) / (count(A) * count(B))`. Las piezas de continuación llevan `##`.
- **Unigram**: empieza grande, poda los tokens cuya eliminación aumenta menos el log-likelihood del corpus.
- **SentencePiece**: entrena BPE o Unigram sobre Unicode crudo. El espacio es `▁`.
- **tiktoken**: encoder rápido para vocabularios pre-construidos. No entrena.
- **Coste de encode ingenuo**: $O(n \cdot \lvert \text{merges} \rvert)$ para una palabra.
- **Número de ventanas**: `max(0, 1 + (N - (T + 1)) // S)` para N ids, contexto T, stride S.

## Valores por defecto y números
type: defaults
from: phases/19-capstone-projects/30-bpe-tokenizer-from-scratch/docs/en.md, phases/05-nlp-foundations-to-advanced/19-subword-tokenization/docs/en.md, phases/10-llms-from-scratch/01-tokenizers/docs/en.md, phases/19-capstone-projects/31-tokenized-dataset-sliding-window/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Alfabeto de bytes | 256 | ids para bytes 0x00 a 0xFF |
| Vocabulario GPT-2 | 50,257 | 256 bytes, 50,000 merges, 1 special |
| Vocabulario BERT WordPiece | 30,522 | Prefijo de continuación `##` |
| Vocabulario Llama 3 | 128,256 | BPE byte-level |
| Vocabulario GPT-4o | 200,019 | Encoding `o200k_base` |
| character_coverage de SentencePiece | 0.9995 | 0.995 para japonés |
| Stride de SlidingWindowDataset | context_length | usado cuando stride es None |
| num_workers de make_dataloader | 0 | trocea un tensor en memoria |

## Solución de problemas
type: troubleshooting
from: phases/05-nlp-foundations-to-advanced/19-subword-tokenization/docs/en.md, phases/10-llms-from-scratch/02-building-a-tokenizer/docs/en.md, phases/19-capstone-projects/30-bpe-tokenizer-from-scratch/docs/en.md, phases/19-capstone-projects/30-bpe-tokenizer-from-scratch/code/main.py, phases/19-capstone-projects/31-tokenized-dataset-sliding-window/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| El modelo saca basura tras el deploy | entrenado con vocabulario A, deployed con el B | comprueba el hash del archivo de tokenizer en CI |
| "hello" y " hello" reciben ids distintos | ambigüedad de espacios | fija `add_special_tokens` y `add_prefix_space` explícitamente |
| El modelo de chat da basura | la plantilla de chat difiere del entrenamiento | casa exactamente el formato de entrenamiento |
| El texto no latino cuesta 5-10x más tokens | vocabulario pesado en inglés | entrena un vocabulario multilingüe mayor |
| El patrón `\p{L}` falla | el `re` de stdlib no tiene Unicode property escapes | instala `regex` |
| Un special token se codifica como bytes | `allow_special` está apagado | pasa `allow_special=True` |
| `KeyError` de id de token desconocido | el id no está en el vocabulario | decodifica solo ids que creó este tokenizer |
| Falta la última ventana | la cola es más corta que T+1 ids | esperado. El slicer la descarta |

## Términos
type: glossary
from: phases/10-llms-from-scratch/01-tokenizers/docs/en.md, phases/10-llms-from-scratch/02-building-a-tokenizer/docs/en.md, phases/05-nlp-foundations-to-advanced/19-subword-tokenization/docs/en.md

- **BPE**: Byte Pair Encoding. Merge iterativo del par más frecuente.
- **NFKC**: normalización Unicode. La ligadura "fi" se vuelve "fi".
- **Merge table**: lista ordenada de fusiones de pares. Es el tokenizer.
- **Pre-tokenización**: reglas de partición antes de BPE, para que los merges queden dentro de las palabras.
- **Fertility**: promedio de tokens por palabra. 1.0 es perfecto.
- **Ratio de compresión**: tokens producidos divididos por bytes de entrada. Menor es mejor.
- **Chat template**: formato específico del modelo de mensajes a una secuencia plana de tokens.
- **Special tokens**: ids reservados que se saltan BPE, como [BOS], [EOS], [PAD].

## Preguntas
type: qa
from: phases/19-capstone-projects/30-bpe-tokenizer-from-scratch/docs/en.md, phases/10-llms-from-scratch/01-tokenizers/docs/en.md, phases/19-capstone-projects/31-tokenized-dataset-sliding-window/docs/en.md

- **¿Por qué un alfabeto de bytes?** Toda entrada UTF-8 cabe en el vocabulario antes de cualquier merge. Sin token desconocido.
- **¿Por qué pre-tokenizar?** Sin ello, los merges cruzan fronteras de palabra y llenan el vocabulario de frases.
- **¿Por qué aplicar merges en orden de rank?** El encoding es entonces determinista y casa con el entrenamiento.
- **¿Vocabulario grande o pequeño?** Grande da secuencias más cortas pero una matriz de embedding mayor.
- **¿Por qué seedear el shuffle?** Dos runs que difieren en un hiperparámetro ven entonces el mismo orden de datos.

## Consejos
type: tips
from: phases/19-capstone-projects/30-bpe-tokenizer-from-scratch/docs/en.md, phases/10-llms-from-scratch/01-tokenizers/docs/en.md, phases/19-capstone-projects/31-tokenized-dataset-sliding-window/docs/en.md, phases/05-nlp-foundations-to-advanced/19-subword-tokenization/docs/en.md

- Prueba el viaje de ida y vuelta con texto no visto, un emoji y un `<|endoftext|>` literal.
- Mide el ratio de compresión en texto held-out, no en el corpus de entrenamiento.
- Codifica el corpus una vez en build time, luego trocea el stream de ids.
- Inserta ids `<|endoftext|>` entre documentos.
- Usa un stride igual a la longitud de contexto para un corpus grande.
- Dimensiona el vocabulario al modelo: 32k para menos de 1B parámetros, 50-100k para 1-10B.