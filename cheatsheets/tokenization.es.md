---
id: tokenization
title: Tokenization and BPE
code: TB
subtitle: Entrena un tokenizador BPE de bytes, codifica y decodifica texto y crea ventanas de entrenamiento con los ID.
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
| Entrenar con tokenizadores de HF | `tokenizer.train(["corpus.txt"], trainer)` |
| Entrenar SentencePiece | `spm.SentencePieceTrainer.train(input="corpus.txt", vocab_size=8000)` |
| Cargar el tokenizador de un modelo | `AutoTokenizer.from_pretrained("meta-llama/Llama-3.1-8B")` |

## Tokenización y pipeline de datos
type: architecture
from: phases/10-llms-from-scratch/02-building-a-tokenizer/docs/en.md, phases/19-capstone-projects/31-tokenized-dataset-sliding-window/docs/en.md

```arch
node | raw | 1,1 | Texto sin procesar |
node | norm | 2,1 | Normalizar | NFKC
node | pre | 3,1 | Pre-tokenizar | dividir en trozos
node | bpe | 4,1 | Fusión BPE | tabla de fusiones
node | spec | 4,2 | Tokens especiales | ids fijos
node | ids | 3,2 | Ids de token | lista plana de ids
node | ds | 2,2 | Dataset de PyTorch | ventanas de T+1 ids
node | dl | 1,2 | DataLoader | barajado con semilla, B x T
edge | raw | norm |
edge | norm | pre |
edge | pre | bpe |
edge | bpe | spec |
edge | spec | ids |
edge | ids | ds | troceo
edge | ds | dl | lote
```

## Entrenar fusiones de BPE
type: annotated-code
lang: python
from: phases/19-capstone-projects/30-bpe-tokenizer-from-scratch/code/main.py

```python
tokenizer.initialize(specials)                 # 256 bytes y después tokens especiales
units = _build_initial_units(corpus)           # tupla de bytes a frecuencia de la palabra
while tokenizer.vocab_size < target_vocab_size:
    pairs = _count_pairs(units)                # ponderación por frecuencia de palabra
    max_count = max(pairs.values())
    candidates = sorted(p for p, c in pairs.items() if c == max_count)
    best = candidates[0]                       # desempate por el par
    if pairs[best] < 2:
        break                                  # ningún par se repite
    new_id = tokenizer._add_token(
        tokenizer.vocab[best[0]] + tokenizer.vocab[best[1]]
    )                                          # siguiente ID libre
    tokenizer.merges[best] = new_id            # el orden indica la prioridad
    units = _apply_merge_to_corpus(units, best, new_id)
```

## Codificar texto nuevo
type: flow
from: phases/19-capstone-projects/30-bpe-tokenizer-from-scratch/docs/en.md, phases/19-capstone-projects/30-bpe-tokenizer-from-scratch/code/main.py

1. **Especiales**: con `allow_special=True`, los strings especiales literales reciben ids reservados.
2. **Pre-tokenizar**: `_pretokenize` parte el texto en espacios y trozos de palabra.
3. **Bytes**: cada trozo se convierte en sus ids de bytes UTF-8.
4. **Orden de fusión**: encuentra la fusión de menor posición que aplica al trozo.
5. **Fusionar**: reemplaza ese par por su id fusionado.
6. **Repetir**: para cuando ninguna fusión de la tabla aplica.
7. **Unir**: concatena los ids de todos los trozos en orden.

## Dataset con ventana deslizante
type: annotated-code
lang: python
from: phases/19-capstone-projects/31-tokenized-dataset-sliding-window/code/main.py

```python
usable = num_ids - (context_length + 1)        # count_windows
return 1 + usable // stride                    # 0 si usable < 0
start = index * self.stride                    # __getitem__
end = start + self.context_length + 1          # T+1 identificadores
window = self.ids[start:end]
return window[:-1].clone(), window[1:].clone()  # entrada y objetivo
generator = torch.Generator()
generator.manual_seed(base_seed + epoch)       # mismo orden al repetir
inputs, targets = next(iter(loader))           # (B, T) y (B, T)
```

## Algoritmos y fórmulas
type: concepts
from: phases/10-llms-from-scratch/01-tokenizers/docs/en.md, phases/05-nlp-foundations-to-advanced/19-subword-tokenization/docs/en.md, phases/19-capstone-projects/31-tokenized-dataset-sliding-window/docs/en.md

- **BPE**: fusiona el par adyacente más frecuente hasta el tamaño de vocabulario objetivo.
- **BPE byte-level**: vocabulario base de exactamente 256 bytes. Sin token desconocido.
- **WordPiece**: fusiona por `count(AB) / (count(A) * count(B))`. Las piezas de continuación llevan `##`.
- **Unigram**: empieza grande, poda los tokens cuya eliminación aumenta menos la verosimilitud del corpus.
- **SentencePiece**: entrena BPE o Unigram sobre Unicode sin normalizar. El espacio es `▁`.
- **tiktoken**: codificador rápido para vocabularios pre-construidos. No entrena.
- **Coste de codificación ingenua**: $O(n \cdot \lvert \text{merges} \rvert)$ para una palabra.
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
| Vocabulario GPT-4o | 200,019 | Codificación `o200k_base` |
| character_coverage de SentencePiece | 0.9995 | 0.995 para japonés |
| Stride de SlidingWindowDataset | context_length | usado cuando stride es None |
| num_workers de make_dataloader | 0 | trocea un tensor en memoria |

## Solución de problemas
type: troubleshooting
from: phases/05-nlp-foundations-to-advanced/19-subword-tokenization/docs/en.md, phases/10-llms-from-scratch/02-building-a-tokenizer/docs/en.md, phases/19-capstone-projects/30-bpe-tokenizer-from-scratch/docs/en.md, phases/19-capstone-projects/30-bpe-tokenizer-from-scratch/code/main.py, phases/19-capstone-projects/31-tokenized-dataset-sliding-window/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Salida basura del modelo tras el despliegue | entrenado con vocabulario A y desplegado con el B | comprueba el hash del archivo del tokenizador en CI |
| "hello" y " hello" reciben ids distintos | ambigüedad de espacios | fija `add_special_tokens` y `add_prefix_space` explícitamente |
| El modelo de chat da basura | la plantilla de chat difiere del entrenamiento | iguala exactamente el formato de entrenamiento |
| El texto no latino cuesta 5-10x más tokens | vocabulario pesado en inglés | entrena un vocabulario multilingüe mayor |
| El patrón `\p{L}` falla | el módulo `re` de la biblioteca estándar no admite escapes de propiedad Unicode | instala `regex` |
| Un token especial se codifica como bytes | `allow_special` está apagado | pasa `allow_special=True` |
| `KeyError` de id de token desconocido | el id no está en el vocabulario | decodifica solo ids que creó este tokenizador |
| Falta la última ventana | la cola es más corta que T+1 ids | esperado. El recortador la descarta |

## Términos
type: glossary
from: phases/10-llms-from-scratch/01-tokenizers/docs/en.md, phases/10-llms-from-scratch/02-building-a-tokenizer/docs/en.md, phases/05-nlp-foundations-to-advanced/19-subword-tokenization/docs/en.md

- **BPE**: Byte Pair Encoding. Fusión iterativa del par más frecuente.
- **NFKC**: normalización Unicode. La ligadura "fi" se vuelve "fi".
- **Tabla de fusiones**: lista ordenada de fusiones de pares. Es el tokenizador.
- **Pre-tokenización**: reglas de partición antes de BPE, para que las fusiones queden dentro de las palabras.
- **Fertility**: promedio de tokens por palabra. 1.0 es perfecto.
- **Ratio de compresión**: tokens producidos divididos por bytes de entrada. Menor es mejor.
- **Plantilla de chat**: formato específico del modelo de mensajes a una secuencia plana de tokens.
- **Tokens especiales**: ids reservados que se saltan BPE, como [BOS], [EOS], [PAD].

## Preguntas
type: qa
from: phases/19-capstone-projects/30-bpe-tokenizer-from-scratch/docs/en.md, phases/10-llms-from-scratch/01-tokenizers/docs/en.md, phases/19-capstone-projects/31-tokenized-dataset-sliding-window/docs/en.md

- **¿Por qué un alfabeto de bytes?** Toda entrada UTF-8 cabe en el vocabulario antes de cualquier fusión. Sin token desconocido.
- **¿Por qué pre-tokenizar?** Sin ello, las fusiones cruzan fronteras de palabra y llenan el vocabulario de frases.
- **¿Por qué aplicar fusiones en orden de tabla?** La codificación es entonces determinista y coincide con el entrenamiento.
- **¿Vocabulario grande o pequeño?** Grande da secuencias más cortas pero una matriz de embedding mayor.
- **¿Por qué fijar una semilla para el barajado?** Dos ejecuciones que difieren en un hiperparámetro ven entonces el mismo orden de datos.

## Consejos
type: tips
from: phases/19-capstone-projects/30-bpe-tokenizer-from-scratch/docs/en.md, phases/10-llms-from-scratch/01-tokenizers/docs/en.md, phases/19-capstone-projects/31-tokenized-dataset-sliding-window/docs/en.md, phases/05-nlp-foundations-to-advanced/19-subword-tokenization/docs/en.md

- Prueba el viaje de ida y vuelta con texto no visto, un emoji y un `<|endoftext|>` literal.
- Mide el ratio de compresión en texto reservado, no en el corpus de entrenamiento.
- Codifica el corpus una vez en tiempo de compilación y luego trocea el flujo de ids.
- Inserta ids `<|endoftext|>` entre documentos.
- Usa un stride igual a la longitud de contexto para un corpus grande.
- Dimensiona el vocabulario al modelo: 32k para menos de 1B parámetros, 50-100k para 1-10B.