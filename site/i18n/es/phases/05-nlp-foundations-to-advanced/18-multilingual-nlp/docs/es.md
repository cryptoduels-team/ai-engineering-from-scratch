# NLP multilingüe

> Un modelo, más de 100 idiomas, cero datos de entrenamiento para la mayoría de ellos. La transferencia interlingüe es el milagro práctico de la década de 2020.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 5 · 04 (GloVe, FastText, Subpalabras), Fase 5 · 11 (Traducción automática)
**Tiempo:** ~45 minutos

## El problema

El inglés tiene miles de millones de ejemplos etiquetados. El urdu tiene miles. El maithili casi no tiene ninguno. Cualquier sistema de NLP práctico que sirva a una audiencia global tiene que funcionar en la larga cola de idiomas donde no existen datos de entrenamiento específicos de la tarea.

Los modelos multilingües resuelven esto entrenando un solo modelo en muchos idiomas simultáneamente. La representación compartida permite al modelo transferir habilidades aprendidas en idiomas con muchos recursos a los de pocos recursos. Haz un ajuste fino del modelo para análisis de sentimiento en inglés, y producirá predicciones de sentimiento sorprendentemente buenas en urdu de inmediato. Eso es la transferencia interlingüe zero-shot, y ha transformado la forma en que el NLP llega al mundo.

Esta lección nombra los tradeoffs, los modelos canónicos y la única decisión que hace tropezar a los equipos nuevos en el trabajo multilingüe: elegir un idioma de origen para la transferencia.

## El concepto

![Transferencia entre idiomas mediante un espacio compartido de embeddings multilingües](../assets/multilingual.svg)

**Vocabulario compartido.** Los modelos multilingües usan un tokenizador SentencePiece o WordPiece entrenado con texto de todos los idiomas objetivo. El vocabulario es compartido: la misma unidad de subpalabra representa el mismo morfema en idiomas emparentados. `anti-` en inglés e italiano recibe el mismo token.

**Representación compartida.** Un transformer preentrenado con modelado de lenguaje enmascarado en muchos idiomas aprende que oraciones semánticamente similares en distintos idiomas producen estados ocultos similares. mBERT, XLM-R y NLLB lo presentan todos. Los embeddings de "cat" en inglés se agrupan cerca de "chat" en francés y "gato" en español, y lo mismo ocurre con los embeddings de oraciones completas.

**Transferencia zero-shot.** Haz un ajuste fino del modelo con datos etiquetados en un idioma (normalmente inglés). En la inferencia, ejecútalo sobre cualquier otro idioma que el modelo admita. No se necesitan etiquetas del idioma objetivo. Los resultados son sólidos para idiomas tipológicamente emparentados y más débiles para los distantes.

**Ajuste fino few-shot.** Añade 100-500 ejemplos etiquetados en el idioma objetivo. La precisión salta al 95-98% de la línea base en inglés en tareas de clasificación. Esta es la palanca más rentable de todo el NLP multilingüe.

## Los modelos

| Modelo | Año | Cobertura | Notas |
|-------|------|----------|-------|
| mBERT | 2018 | 104 idiomas | Entrenado con Wikipedia. Primer LM multilingüe práctico. Débil en idiomas de pocos recursos. |
| XLM-R | 2019 | 100 idiomas | Entrenado con CommonCrawl (mucho más grande que Wikipedia). Establece la línea base interlingüe. Base 270M, Large 550M. |
| XLM-V | 2023 | 100 idiomas | XLM-R con vocabulario de 1M de tokens (frente a 250k). Mejor en idiomas de pocos recursos. |
| mT5 | 2020 | 101 idiomas | Arquitectura T5 para generación multilingüe. |
| NLLB-200 | 2022 | 200 idiomas | Modelo de traducción de Meta; incluye 55 idiomas con pocos recursos. |
| BLOOM | 2022 | 46 idiomas + 13 de programación | LLM abierto de 176B entrenado de forma multilingüe. |
| Aya-23 | 2024 | 23 idiomas | LLM multilingüe de Cohere. Fuerte en árabe, hindi y suajili. |

Elige según el caso de uso. La clasificación funciona bien con XLM-R-base como valor por defecto sensato. Las tareas de generación requieren mT5 o NLLB según se trate de traducción o de generación abierta. El trabajo estilo LLM se empareja con Aya-23 o Claude mediante prompting multilingüe explícito.

## La decisión del idioma de origen (investigación de 2026)

La mayoría de los equipos adopta por defecto el inglés como origen del ajuste fino. La investigación reciente (2026) muestra que esto suele ser un error.

La similitud entre idiomas predice la calidad de la transferencia mejor que el tamaño bruto del corpus. Para objetivos eslavos, el alemán o el ruso suelen superar al inglés. Para objetivos índicos, el hindi suele superar al inglés. La métrica de similitud **qWALS** (2026, basada en las características del World Atlas of Language Structures) cuantifica esto. **LANGRANK** (Lin et al., ACL 2019) es un método anterior e independiente que ordena los idiomas de origen candidatos a partir de una combinación de similitud lingüística, tamaño de corpus y parentesco genético.

Regla práctica: si tu idioma objetivo tiene un pariente tipológicamente cercano con muchos recursos, prueba primero a hacer un ajuste fino en ese idioma y luego compara con el ajuste fino en inglés.

```figure
n5-crosslingual-bridge
```

## Constrúyelo

### Paso 1: clasificación interlingüe zero-shot

```python
from transformers import AutoTokenizer, AutoModelForSequenceClassification
import torch

tok = AutoTokenizer.from_pretrained("joeddav/xlm-roberta-large-xnli")
model = AutoModelForSequenceClassification.from_pretrained("joeddav/xlm-roberta-large-xnli")


def classify(text, candidate_labels, hypothesis_template="This text is about {}."):
    scores = {}
    for label in candidate_labels:
        hypothesis = hypothesis_template.format(label)
        inputs = tok(text, hypothesis, return_tensors="pt", truncation=True)
        with torch.no_grad():
            logits = model(**inputs).logits[0]
        entail_score = torch.softmax(logits, dim=-1)[2].item()
        scores[label] = entail_score
    return dict(sorted(scores.items(), key=lambda x: -x[1]))


print(classify("I love this product!", ["positive", "negative", "neutral"]))
print(classify("मुझे यह उत्पाद पसंद है!", ["positive", "negative", "neutral"]))
print(classify("J'adore ce produit !", ["positive", "negative", "neutral"]))
```

Un modelo, tres idiomas, la misma API. XLM-R entrenado con datos de NLI transfiere bien a la clasificación mediante el truco del entailment.

### Paso 2: espacio de embeddings multilingüe

```python
from sentence_transformers import SentenceTransformer
import numpy as np

model = SentenceTransformer("sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2")

pairs = [
    ("The cat is sleeping.", "Le chat dort."),
    ("The cat is sleeping.", "El gato está durmiendo."),
    ("The cat is sleeping.", "Die Katze schläft."),
    ("The cat is sleeping.", "The dog is barking."),
]

for eng, other in pairs:
    emb_eng = model.encode([eng], normalize_embeddings=True)[0]
    emb_other = model.encode([other], normalize_embeddings=True)[0]
    sim = float(np.dot(emb_eng, emb_other))
    print(f"  {eng!r} <-> {other!r}: cos={sim:.3f}")
```

Las traducciones quedan cerca en el espacio de embeddings. Una oración inglesa distinta queda más lejos. Esto es lo que hace que la recuperación interlingüe, el clustering y la similitud funcionen.

### Paso 3: estrategia de ajuste fino few-shot

```python
from transformers import TrainingArguments, Trainer
from datasets import Dataset


def few_shot_finetune(base_model, base_tokenizer, examples):
    ds = Dataset.from_list(examples)

    def tokenize_fn(ex):
        out = base_tokenizer(ex["text"], truncation=True, max_length=128)
        out["labels"] = ex["label"]
        return out

    ds = ds.map(tokenize_fn)
    args = TrainingArguments(
        output_dir="out",
        per_device_train_batch_size=8,
        num_train_epochs=5,
        learning_rate=2e-5,
        save_strategy="no",
    )
    trainer = Trainer(model=base_model, args=args, train_dataset=ds)
    trainer.train()
    return base_model
```

Para 100-500 ejemplos en el idioma objetivo, `num_train_epochs=5` y `learning_rate=2e-5` son los valores por defecto seguros. Tasas de aprendizaje más altas hacen colapsar la alineación multilingüe y obtienes un modelo solo en inglés.

## Evaluación que realmente funciona

- **Precisión por idioma en conjuntos held-out.** No agregada. El agregado oculta la larga cola.
- **Compara contra una línea base monolingüe.** Para idiomas con datos suficientes, un modelo monolingüe entrenado desde cero a veces supera al multilingüe. Haz la prueba.
- **Pruebas a nivel de entidades.** Entidades nombradas en el idioma objetivo. Los modelos multilingües suelen tener una tokenización débil para escrituras alejadas del latín.
- **Consistencia interlingüe.** El mismo significado en dos idiomas debería producir la misma predicción. Mide la brecha.

## Úsalo

El stack de 2026:

| Tarea | Recomendado |
|-----|-------------|
| Clasificación, 100 idiomas | XLM-R-base (~270M) con ajuste fino |
| Clasificación de texto zero-shot | `joeddav/xlm-roberta-large-xnli` |
| Embeddings multilingües de oraciones | `sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2` |
| Traducción, 200 idiomas | `facebook/nllb-200-distilled-600M` (ver lección 11) |
| Generativo multilingüe | Claude, GPT-4, Aya-23, mT5-XXL |
| NLP para idiomas con pocos recursos | XLM-V o un ajuste fino específico de dominio sobre un idioma emparentado con muchos recursos |

Si el rendimiento importa, reserva siempre presupuesto para el ajuste fino en el idioma objetivo. Zero-shot es un punto de partida, no una respuesta final.

### El impuesto de la tokenización (qué sale mal en los idiomas con pocos recursos)

Los modelos multilingües comparten un único tokenizador entre todos sus idiomas. Ese vocabulario está entrenado con un corpus dominado por el inglés, el francés, el español, el chino y el alemán. Para cualquier idioma fuera del conjunto dominante, tres impuestos se acumulan en silencio:

- **Impuesto de fertilidad.** El texto en idiomas con pocos recursos se tokeniza en muchos más tokens por palabra que el inglés. Una oración en hindi puede necesitar 3-5x los tokens de una oración inglesa equivalente. Ese 3-5x se come tu ventana de contexto, tu eficiencia de entrenamiento y tu latencia.
- **Impuesto de recuperación de variantes.** Cada error tipográfico, variante diacrítica, discrepancia de normalización Unicode o variación de mayúsculas y minúsculas se convierte en una secuencia sin relación, de arranque en frío, en el espacio de embeddings. El modelo no puede aprender correspondencias ortográficas que un hablante nativo da por obvias.
- **Impuesto de desbordamiento de capacidad.** Los impuestos 1 y 2 consumen posiciones de contexto, profundidad de capas y dimensiones de embedding. Lo que queda para el razonamiento real es sistemáticamente más pequeño de lo que obtiene del mismo modelo un idioma con muchos recursos.

El síntoma práctico: tu modelo entrena con normalidad en hindi, la curva de pérdida parece correcta, la perplejidad de evaluación parece razonable y las salidas en producción son sutilmente incorrectas. La morfología colapsa a mitad de oración. Las inflexiones raras quedan irrecuperables. **No puedes resolver un tokenizador roto a fuerza de datos.**

Mitigaciones: elige un tokenizador con buena cobertura para tu idioma objetivo (el vocabulario de 1M de tokens de XLM-V es una solución directa); verifica la fertilidad de la tokenización en texto objetivo held-out antes de entrenar; usa un fallback a nivel de byte (SentencePiece `byte_fallback=True`, BPE a nivel de byte al estilo GPT-2) para escrituras verdaderamente de cola larga, de modo que nada sea nunca OOV.

## Ponlo en producción

Guarda como `outputs/skill-multilingual-picker.md`:

```markdown
---
name: multilingual-picker
description: Elige idioma origen, modelo objetivo y plan de evaluación para una tarea de NLP multilingüe.
version: 1.0.0
phase: 5
lesson: 18
tags: [nlp, multilingual, cross-lingual]
---

Dados los requisitos (idiomas objetivo, tipo de tarea, datos etiquetados disponibles por idioma), devuelves:

1. Idioma origen para el ajuste. Por defecto, inglés; consulta LANGRANK o qWALS si el idioma objetivo tiene un idioma de altos recursos tipológicamente cercano.
2. Modelo base. XLM-R (clasificación), mT5 (generación), NLLB (traducción), Aya-23 (LLM generativo).
3. Presupuesto few-shot. Empieza con 100-500 ejemplos en el idioma objetivo si están disponibles. Cero-shot solo si etiquetar no es viable.
4. Plan de evaluación. Exactitud por idioma (no agregada), consistencia entre idiomas, F1 a nivel de entidad en sistemas de escritura no latinos.

Rechaza publicar un modelo multilingüe sin evaluación por idioma: las métricas agregadas ocultan los fallos de la cola larga. Señala que los sistemas de escritura con baja cobertura de tokenización (amárico, tigriña, muchas lenguas africanas) necesitan un modelo con respaldo de bytes (SentencePiece con byte_fallback=True o un tokenizador a nivel de byte como GPT-2).
```

## Ejercicios

1. **Fácil.** Ejecuta el pipeline de clasificación zero-shot sobre 10 oraciones por idioma en inglés, francés, hindi y árabe. Indica la precisión en cada uno. Deberías ver un francés fuerte, un hindi decente y un árabe variable.
2. **Medio.** Usa `paraphrase-multilingual-MiniLM-L12-v2` para construir un recuperador interlingüe sobre un corpus pequeño con idiomas mezclados. Consulta en inglés y recupera documentos en cualquier idioma. Mide el recall@5.
3. **Difícil.** Compara el ajuste fino con origen en inglés y con origen en hindi para una tarea de clasificación en hindi. Usa 500 ejemplos del idioma objetivo para el ajuste fino few-shot en ambos regímenes. Indica qué origen produce mejor precisión en hindi y por cuánto. Esta es la tesis de LANGRANK en miniatura.

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|-----------------|-----------------------|
| Modelo multilingüe | Un modelo, muchos idiomas | Vocabulario y parámetros compartidos entre idiomas. |
| Transferencia interlingüe | Entrenar en un idioma, ejecutar en otro | Ajuste fino en el origen, evaluación en el objetivo sin etiquetas del idioma objetivo. |
| Zero-shot | Sin etiquetas del idioma objetivo | Transferencia sin ajuste fino en el idioma objetivo. |
| Few-shot | Pocas etiquetas del objetivo | 100-500 ejemplos del idioma objetivo usados para ajuste fino. |
| mBERT | Primer LM multilingüe | BERT de 104 idiomas preentrenado con Wikipedia. |
| XLM-R | Línea base interlingüe estándar | RoBERTa de 100 idiomas preentrenado con CommonCrawl. |
| NLLB | MT de 200 idiomas de Meta | No Language Left Behind. Incluye 55 idiomas con pocos recursos. |

## Lecturas adicionales

- [Conneau et al. (2019). Unsupervised Cross-lingual Representation Learning at Scale](https://arxiv.org/abs/1911.02116) — el artículo de XLM-R.
- [Pires, Schlinger, Garrette (2019). How Multilingual is Multilingual BERT?](https://arxiv.org/abs/1906.01502) — el artículo de análisis que dio inicio a la línea de investigación sobre transferencia interlingüe.
- [Costa-jussà et al. (2022). No Language Left Behind](https://arxiv.org/abs/2207.04672) — el artículo de NLLB-200.
- [Üstün et al. (2024). Aya Model: An Instruction Finetuned Open-Access Multilingual Language Model](https://arxiv.org/abs/2402.07827) — Aya, el LLM multilingüe de Cohere.
- [Language Similarity Predicts Cross-Lingual Transfer Learning Performance (2026)](https://www.mdpi.com/2504-4990/8/3/65) — el artículo de qWALS / LANGRANK sobre el idioma de origen.