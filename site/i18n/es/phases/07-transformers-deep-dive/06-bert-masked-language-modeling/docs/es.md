# BERT — Modelado del lenguaje enmascarado

> GPT predice la siguiente palabra. BERT predice una palabra que falta. Una frase de diferencia — y media década de todo lo que tiene forma de embedding.

**Tipo:** Construir
**Lenguajes:** Python, Rust
**Prerrequisitos:** Fase 7 · 05 (Transformer completo), Fase 5 · 02 (Representación de texto)
**Tiempo:** ~45 minutos

## El problema

En 2018 cada tarea de PLN — sentimiento, NER, QA, entailment — entrenaba su propio modelo desde cero con sus propios datos etiquetados. No existía un checkpoint preentrenado de "entiende inglés" sobre el que hacer un ajuste fino. ELMo (2018) mostró que se podían preentrenar embeddings contextuales con un LSTM bidireccional; ayudaba, pero no generalizaba.

BERT (Devlin et al. 2018) se preguntó: ¿y si tomamos un codificador Transformer, lo entrenamos con cada frase de internet y lo obligamos a predecir las palabras que faltan usando contexto de ambos lados? Después haces un ajuste fino de una cabeza para tu tarea downstream. La eficiencia en parámetros fue una revelación.

El resultado: en 18 meses, BERT y sus variantes (RoBERTa, ALBERT, ELECTRA) dominaron cada leaderboard de PLN que existía. Para 2020, cada buscador, pipeline de moderación de contenido y sistema de búsqueda semántica del planeta llevaba un BERT dentro.

En 2026, los modelos encoder-only siguen siendo la herramienta correcta para clasificación, recuperación y extracción estructurada — corren 5–10× más rápido por token que los decodificadores y sus embeddings son la columna vertebral de todo stack de recuperación moderno. ModernBERT (dic. 2024) llevó la arquitectura a contexto de 8K con Flash Attention + RoPE + GeGLU.

## El concepto

![Modelado de lenguaje enmascarado: selección de tokens, enmascaramiento y predicción de los originales](../assets/bert-mlm.svg)

### La señal de entrenamiento

Toma una frase: `the quick brown fox jumps over the lazy dog`.

Enmascara el 15% de los tokens al azar:

```
input:  the [MASK] brown fox jumps [MASK] the lazy dog
target: the  quick brown fox jumps  over  the lazy dog
```

Entrena al modelo para predecir los tokens originales en las posiciones enmascaradas. Como el codificador es bidireccional, predecir `[MASK]` en la posición 1 puede usar `brown fox jumps` en las posiciones 2+. Eso es lo que GPT no puede hacer.

### Las reglas de máscara de BERT

De ese 15% de tokens seleccionados para predicción:

- El 80% se reemplaza con `[MASK]`.
- El 10% se reemplaza con un token aleatorio.
- El 10% se deja sin cambios.

¿Por qué no siempre `[MASK]`? Porque `[MASK]` nunca aparece en tiempo de inferencia. Entrenar al modelo para esperar `[MASK]` en el 100% de las posiciones enmascaradas crearía un cambio de distribución entre preentrenamiento y ajuste fino. El 10% aleatorio + 10% sin cambios mantiene honesto al modelo.

### Next Sentence Prediction (NSP) — y por qué se descartó

El BERT original también entrenaba con NSP: dadas dos frases A y B, predecir si B sigue a A. RoBERTa (2019) lo probó mediante ablación y mostró que NSP perjudicaba, no ayudaba. Los codificadores modernos lo omiten.

### Lo que cambió en 2026: ModernBERT

El paper de ModernBERT de 2024 reconstruyó el bloque con primitivas de 2026:

| Componente | BERT original (2018) | ModernBERT (2024) |
|-----------|----------------------|-------------------|
| Posicional | Absoluto aprendido | RoPE |
| Activación | GELU | GeGLU |
| Normalización | LayerNorm | Pre-norm RMSNorm |
| Atención | Densa completa | Local (128) + global alternada |
| Longitud de contexto | 512 | 8192 |
| Tokenizador | WordPiece | BPE |

Y a diferencia del stack de 2018, es nativo de Flash Attention. La inferencia a longitud de secuencia 8K es 2–3× más rápida que la de DeBERTa-v3, con mejores puntuaciones en GLUE.

### Casos de uso que todavía eligen un codificador en 2026

| Tarea | Por qué un codificador supera a un decodificador |
|------|---------------------------|
| Recuperación / embeddings de búsqueda semántica | Contexto bidireccional = mejor calidad de embedding por token |
| Clasificación (sentimiento, intención, toxicidad) | Un solo pase hacia adelante; sin sobrecoste de generación |
| NER / etiquetado de tokens | Salida por posición, bidireccional de forma nativa |
| Entailment zero-shot (NLI) | Cabeza de clasificación sobre el codificador |
| Reranker para RAG | Puntuación con cross-encoder, 10x más rápida que los rerankers de LLM |

```figure
transformer-residual
```

## Constrúyelo

### Paso 1: lógica de enmascaramiento

Véase `code/main.py`. La función `create_mlm_batch` toma una lista de IDs de tokens, un tamaño de vocabulario y una probabilidad de máscara. Devuelve los IDs de entrada (con las máscaras aplicadas) y las etiquetas (solo en las posiciones enmascaradas, -100 en el resto — la convención de ignore index de PyTorch).

```python
def create_mlm_batch(tokens, vocab_size, mask_prob=0.15, rng=None):
    input_ids = list(tokens)
    labels = [-100] * len(tokens)
    for i, t in enumerate(tokens):
        if rng.random() < mask_prob:
            labels[i] = t
            r = rng.random()
            if r < 0.8:
                input_ids[i] = MASK_ID
            elif r < 0.9:
                input_ids[i] = rng.randrange(vocab_size)
            # else: keep original
    return input_ids, labels
```

### Paso 2: ejecutar la predicción MLM sobre un corpus diminuto

Entrena un codificador de 2 capas + cabeza MLM sobre un vocabulario de 20 palabras, 200 frases. Sin gradiente — hacemos comprobaciones de sanidad con pases hacia adelante. El entrenamiento completo requiere PyTorch.

### Paso 3: comparar tipos de máscara

Muestra cómo la regla de tres vías mantiene al modelo utilizable sin `[MASK]`. Predice sobre una frase sin enmascarar y sobre una frase enmascarada. Ambas deberían producir distribuciones de tokens razonables porque el modelo vio ambos patrones durante el entrenamiento.

### Paso 4: ajuste fino de la cabeza

Reemplaza la cabeza MLM por una cabeza de clasificación sobre un dataset de sentimiento de juguete. Solo se entrena la cabeza; el codificador queda congelado. Este es el patrón que sigue toda aplicación de BERT.

## Úsalo

```python
from transformers import AutoModel, AutoTokenizer

tok = AutoTokenizer.from_pretrained("answerdotai/ModernBERT-base")
model = AutoModel.from_pretrained("answerdotai/ModernBERT-base")

text = "Attention is all you need."
inputs = tok(text, return_tensors="pt")
out = model(**inputs).last_hidden_state   # (1, N, 768)
```

**Los modelos de embeddings son BERT con ajuste fino.** Los modelos `sentence-transformers` como `all-MiniLM-L6-v2` son BERT entrenados con pérdida contrastiva. El codificador es el mismo. La pérdida cambió.

**Los rerankers cross-encoder también son BERT con ajuste fino.** Clasificación por pares sobre `[CLS] query [SEP] doc [SEP]`. La atención bidireccional entre consulta y documento es exactamente lo que da a los cross-encoders su ventaja de calidad sobre los biencoders.

**Cuándo no elegir BERT en 2026.** Cualquier tarea generativa. El codificador no tiene forma sensata de producir tokens de manera autorregresiva. También: cualquier caso por debajo de 1B de parámetros donde un decodificador pequeño pueda igualar la calidad con más flexibilidad (Phi-3-Mini, Qwen2-1.5B).

## Lánzalo

Véase `outputs/skill-bert-finetuner.md`. La skill delimita el alcance de un ajuste fino de BERT (elección del backbone, especificación de la cabeza, datos, evaluación, parada) para una nueva tarea de clasificación o extracción.

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py` e imprime la distribución de máscaras sobre 10.000 tokens. Confirma que se selecciona ~15% y que, de esos, ~80% se convierten en `[MASK]`.
2. **Medio.** Implementa el enmascaramiento de palabras completas (whole-word masking): si una palabra se tokeniza en subwords, enmascara todos los subwords juntos o ninguno. Mide si esto mejora la precisión del MLM en un corpus de 500 frases.
3. **Difícil.** Entrena un BERT diminuto (2 capas, d=64) sobre 10.000 frases de un dataset público. Haz un ajuste fino del token `[CLS]` para sentimiento en SST-2. Compáralo con un baseline decoder-only con el mismo número de parámetros — ¿cuál gana?

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|-----------------------|
| MLM | "Modelado del lenguaje enmascarado" | Señal de entrenamiento: reemplazar al azar el 15% de los tokens con `[MASK]` y predecir los originales. |
| Bidireccional | "Mira hacia ambos lados" | La atención del codificador no tiene máscara causal — cada posición ve todas las demás posiciones. |
| `[CLS]` | "El token del pooler" | Un token especial que se antepone a cada secuencia; su embedding final se usa como la representación a nivel de frase. |
| `[SEP]` | "Separador de segmentos" | Separa secuencias emparejadas (p. ej. consulta/doc, frase A/B). |
| NSP | "Predicción de la siguiente frase" | La segunda tarea de preentrenamiento de BERT; se mostró inútil en RoBERTa y se abandonó tras 2019. |
| Ajuste fino | "Adaptar a una tarea" | Dejar el codificador casi congelado; entrenar una cabeza pequeña encima para la tarea downstream. |
| Cross-encoder | "Un reranker" | Un BERT que toma consulta y documento como entrada y produce una puntuación de relevancia. |
| ModernBERT | "Actualización de 2024" | Codificador reconstruido con RoPE, RMSNorm, GeGLU, atención local/global alternada y contexto de 8K. |

## Lecturas adicionales

- [Devlin et al. (2018). BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding](https://arxiv.org/abs/1810.04805) — el paper original.
- [Liu et al. (2019). RoBERTa: A Robustly Optimized BERT Pretraining Approach](https://arxiv.org/abs/1907.11692) — cómo entrenar BERT bien; elimina NSP.
- [Clark et al. (2020). ELECTRA: Pre-training Text Encoders as Discriminators Rather Than Generators](https://arxiv.org/abs/2003.10555) — la detección de tokens reemplazados supera al MLM con el mismo cómputo.
- [Warner et al. (2024). Smarter, Better, Faster, Longer: A Modern Bidirectional Encoder](https://arxiv.org/abs/2412.13663) — el paper de ModernBERT.
- [HuggingFace `modeling_bert.py`](https://github.com/huggingface/transformers/blob/main/src/transformers/models/bert/modeling_bert.py) — la referencia canónica de codificadores.