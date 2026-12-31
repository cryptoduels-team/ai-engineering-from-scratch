# Traducción automática

> La traducción es la tarea que financió la investigación en PLN durante treinta años y que sigue pagando hoy.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 5 · 10 (Mecanismo de atención), Fase 5 · 04 (GloVe, FastText, Subword)
**Tiempo:** ~75 minutos

## El problema

Un modelo lee una frase en un idioma y produce una frase en otro. La longitud varía. El orden de las palabras varía. Algunas palabras del origen corresponden a varias del destino y viceversa. Los modismos se niegan a la correspondencia uno a uno. "I miss you" en francés es "tu me manques" — literalmente "tú me faltas". Ninguna alineación a nivel de palabra sobrevive a eso.

La traducción automática es la tarea que obligó al PLN a inventar los encoder-decoders, la atención, los transformers y, finalmente, todo el paradigma LLM. Cada avance llegó porque la calidad de la traducción era medible y la brecha entre humano y máquina era terca.

Esta lección se salta la lección de historia y enseña el pipeline funcional de 2026: encoder-decoder multilingüe preentrenado (NLLB-200 o mBART), tokenización por subpalabras, beam search, evaluación con BLEU y chrF, y el puñado de modos de fallo que todavía llegan a producción sin detectarse.

## El concepto

![Traducción automática: tokenización, codificación, decodificación con atención y destokenización](../assets/mt-pipeline.svg)

La MT moderna es un encoder-decoder Transformer entrenado sobre texto paralelo. El encoder lee el origen con la tokenización de su idioma. El decoder genera el destino, una subpalabra cada vez, usando la salida del encoder mediante cross-attention (lección 10). La decodificación usa beam search para evitar la trampa del greedy decoding. La salida se detokeniza, se le aplica detruecasing y se puntúa frente a una referencia.

Tres decisiones operativas determinan la calidad real de la MT.

- **Tokenizador.** SentencePiece BPE entrenado sobre un corpus multilingüe. Un vocabulario compartido entre idiomas es lo que habilita los pares zero-shot en NLLB.
- **Tamaño del modelo.** NLLB-200 destilado de 600M cabe en un portátil. NLLB-200 3.3B es el defecto publicado para producción. 54.5B es el techo de la investigación.
- **Decodificación.** Ancho de beam 4-5 para contenido general. Penalización de longitud para evitar salidas demasiado cortas. Constrained decoding cuando necesitas consistencia terminológica.

```figure
seq2seq-alignment
```

## Constrúyelo

### Paso 1: una llamada a un modelo MT preentrenado

```python
from transformers import AutoTokenizer, AutoModelForSeq2SeqLM

model_id = "facebook/nllb-200-distilled-600M"
tok = AutoTokenizer.from_pretrained(model_id, src_lang="eng_Latn")
model = AutoModelForSeq2SeqLM.from_pretrained(model_id)

src = "The cats are running."
inputs = tok(src, return_tensors="pt")

out = model.generate(
    **inputs,
    forced_bos_token_id=tok.convert_tokens_to_ids("fra_Latn"),
    num_beams=5,
    length_penalty=1.0,
    max_new_tokens=64,
)
print(tok.batch_decode(out, skip_special_tokens=True)[0])
```

```text
Les chats courent.
```

Aquí importan tres cosas. `src_lang` le dice al tokenizador qué escritura y qué segmentación aplicar. `forced_bos_token_id` le dice al decoder qué idioma generar. Ambos son trucos específicos de NLLB; mBART y M2M-100 usan sus propias convenciones y no son intercambiables.

### Paso 2: BLEU y chrF

BLEU mide el solapamiento de n-gramas entre la salida y la referencia. Cuatro tamaños de n-gramas de referencia (1-4), media geométrica de las precisiones, penalización por brevedad ante salidas demasiado cortas. La puntuación está en [0, 100]. De uso extendido. Frustrante de interpretar: 30 BLEU es "usable"; 40 es "bueno"; 50 es "excepcional"; diferencias de menos de 1 BLEU son ruido.

chrF mide la puntuación F a nivel de carácter. Es más sensible en lenguas morfológicamente ricas, donde BLEU infracuenta las coincidencias. A menudo se reporta junto a BLEU.

```python
import sacrebleu

hypotheses = ["Les chats courent."]
references = [["Les chats courent."]]

bleu = sacrebleu.corpus_bleu(hypotheses, references)
chrf = sacrebleu.corpus_chrf(hypotheses, references)
print(f"BLEU: {bleu.score:.1f}  chrF: {chrf.score:.1f}")
```

Usa siempre `sacrebleu`. Normaliza la tokenización de modo que las puntuaciones sean comparables entre artículos. Implementar tu propio cálculo de BLEU es cómo aparecen los benchmarks engañosos.

### La jerarquía de evaluación de tres niveles (2026)

La evaluación moderna de MT usa tres familias de métricas complementarias. Despliega con al menos dos.

- **Heurísticas** (BLEU, chrF). Rápidas, basadas en referencia, interpretables, insensibles a la paráfrasis. Úsalas para comparar con sistemas antiguos y para detectar regresiones.
- **Aprendidas** (COMET, BLEURT, BERTScore). Modelos neuronales entrenados con juicio humano; comparan la similitud semántica de la traducción con el origen y la referencia. COMET tiene la mayor asociación con la investigación en MT desde 2023 y es el defecto de producción en 2026 cuando la calidad importa.
- **LLM como juez** (sin referencia). Se le pide a un modelo grande que puntúe traducciones en fluidez, adecuación, tono y pertinencia cultural. GPT-4 como juez coincide con el criterio humano ~80% de las veces cuando la rúbrica está bien diseñada. Úsalo para contenido abierto donde no existe referencia.

Stack práctico de 2026: `sacrebleu` para BLEU y chrF, `unbabel-comet` para COMET, y un LLM con prompt para la señal final de cara al usuario. Calibra cada métrica contra 50-100 ejemplos etiquetados por humanos antes de confiar en ella sobre datos de producción.

Las métricas sin referencia (COMET-QE, BLEURT-QE, LLM como juez) permiten evaluar traducciones sin una referencia, lo cual importa en pares de idiomas de cola larga donde no existen traducciones de referencia.

### Paso 3: qué se rompe en producción

El pipeline de arriba traducirá con fluidez el 80% de las veces y fallará en silencio el 20% restante. Modos de fallo identificados:

- **Alucinación.** El modelo inventa contenido que no estaba en el origen. Común con vocabulario de dominio desconocido. Síntoma: la salida es fluida pero afirma hechos que el origen no declaraba. Mitigación: constrained decoding sobre términos del dominio, revisión humana del contenido regulado, monitorización de salidas mucho más largas que la entrada.
- **Generación fuera de objetivo (off-target).** El modelo traduce al idioma equivocado. NLLB es sorprendentemente propenso a esto en pares de idiomas poco frecuentes. Mitigación: verifica `forced_bos_token_id` y decodifica siempre con una comprobación de identificación de idioma sobre la salida.
- **Deriva terminológica.** "Sign up" se convierte en "s'inscrire" en el documento 1 y en "créer un compte" en el documento 2. Para texto de interfaz y cadenas de cara al usuario, la consistencia importa más que la calidad bruta. Mitigación: decodificación restringida por glosario o diccionario de posedición.
- **Desajuste de formalidad.** El "tu" frente al "vous" del francés, los niveles de cortesía del japonés. El modelo elige la forma que resultó más común en el entrenamiento. Para contenido de cara al cliente esto suele estar mal. Mitigación: prefijo de prompt con un token de formalidad si el modelo lo admite, o ajuste fino de un modelo pequeño con corpus solo formales.
- **Explosión de longitud con entradas cortas.** Las frases de entrada muy cortas suelen producir traducciones demasiado largas porque la penalización de longitud se desploma por debajo de ~5 tokens de origen. Mitigación: límite duro de longitud máxima proporcional a la longitud del origen.

### Paso 4: ajuste fino para un dominio

Los modelos preentrenados son generalistas. La traducción legal, médica o de diálogos de videojuegos se beneficia de forma medible del ajuste fino con datos paralelos del dominio. La receta no es exótica:

```python
from transformers import Trainer, TrainingArguments
from datasets import Dataset

pairs = [
    {"src": "The defendant pleaded guilty.", "tgt": "L'accusé a plaidé coupable."},
]

ds = Dataset.from_list(pairs)


def preprocess(ex):
    return tok(
        ex["src"],
        text_target=ex["tgt"],
        truncation=True,
        max_length=128,
        padding="max_length",
    )


ds = ds.map(preprocess, remove_columns=["src", "tgt"])

args = TrainingArguments(output_dir="out", per_device_train_batch_size=4, num_train_epochs=3, learning_rate=3e-5)
Trainer(model=model, args=args, train_dataset=ds).train()
```

Unos pocos miles de ejemplos paralelos de alta calidad superan a unos cientos de miles ruidosos extraídos de la web. La calidad de los datos de entrenamiento es la palanca más grande en producción.

## Úsalo

El stack de producción para MT en 2026:

| Caso de uso | Punto de partida recomendado |
|---------|---------------------------|
| Cualquier par, 200 idiomas | `facebook/nllb-200-distilled-600M` (portátil) o `nllb-200-3.3B` (producción) |
| Centrado en inglés, alta calidad, 50 idiomas | `facebook/mbart-large-50-many-to-many-mmt` |
| Ejecuciones cortas, inferencia barata, inglés-francés/alemán/español | Modelos Helsinki-NLP / Marian |
| Latencia crítica, en el navegador | Marian cuantizado con ONNX (~50 MB) |
| Calidad máxima, dispuesto a pagar | GPT-4 / Claude / Gemini con prompts de traducción |

Los LLM ahora superan a los modelos de MT especializados en varios pares de idiomas a fecha de 2026, en particular en contenido idiomático y contexto largo. El tradeoff son el coste por token y la latencia. Elige un LLM cuando la longitud del contexto, la consistencia estilística o la adaptación al dominio vía prompting importan más que el rendimiento.

## Lánzalo a producción

Guarda como `outputs/skill-mt-evaluator.md`:

```markdown
---
name: mt-evaluator
description: Evalúa una salida de traducción automática antes de publicarla.
version: 1.0.0
phase: 5
lesson: 11
tags: [nlp, translation, evaluation]
---

Dado un texto origen y una traducción candidata, devuelves:

1. Estimación automática de la puntuación. Rangos de BLEU y chrF que cabría esperar. Indica si hay una referencia disponible.
2. Lista de comprobación verificable por una persona, con cinco puntos: (a) preservación del contenido (sin alucinaciones), (b) idioma correcto, (c) adecuación de registro y formalidad, (d) consistencia terminológica con el glosario, si se aporta, (e) sin truncamiento ni explosión de longitud.
3. Un problema específico del dominio que sondear. Por ejemplo, para textos legales: entidades nombradas y citas de leyes. Para textos médicos: nombres de fármacos y dosis. Para interfaces: variables de marcador `{name}`.
4. Indicador de confianza. "Publicar" / "Publicar con revisión" / "No publicar". Ata el resultado a la gravedad de los problemas hallados en el paso 2.

Rechaza publicar una traducción sin una comprobación de identificación de idioma sobre la salida. Rechaza evaluar sin referencia, salvo que el usuario acepte explícitamente la puntuación sin referencia (COMET-QE, BLEURT-QE). Señala que cualquier contenido de más de 1000 tokens probablemente necesite traducción por fragmentos.
```

## Ejercicios

1. **Fácil.** Traduce un párrafo en inglés de 5 frases al francés y de vuelta al inglés usando `nllb-200-distilled-600M`. Mide cuánto se parece el resultado del recorrido de ida y vuelta al original. Deberías ver preservación semántica con deriva en la elección de palabras.
2. **Medio.** Implementa una comprobación de identificación de idioma sobre las salidas de traducción usando `fasttext lid.176` o `langdetect`. Intégrala en la llamada de MT para que las generaciones fuera de objetivo se detecten antes de devolverlas.
3. **Difícil.** Haz un ajuste fino de `nllb-200-distilled-600M` sobre un corpus de dominio de 5000 pares a tu elección. Mide BLEU en un conjunto reservado (held-out) antes y después del ajuste fino. Informa qué tipos de frases mejoraron y cuáles empeoraron.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|-----------------------|
| BLEU | Puntuación de traducción | Precisión de n-gramas con penalización por brevedad. [0, 100]. |
| chrF | Puntuación F de caracteres | Puntuación F a nivel de carácter. Más sensible para lenguas morfológicamente ricas. |
| NMT | MT neuronal | Encoder-decoder Transformer entrenado sobre texto paralelo. El predeterminado desde 2017 en adelante. |
| NLLB | No Language Left Behind | Familia de modelos de MT de 200 idiomas de Meta. |
| Constrained decoding | Salida controlada | Forzar que determinados tokens o n-gramas aparezcan / no aparezcan en la salida. |
| Alucinación | Contenido inventado | Salida del modelo no respaldada por el origen. |

## Lecturas adicionales

- [Costa-jussà et al. (2022). No Language Left Behind: Scaling Human-Centered Machine Translation](https://arxiv.org/abs/2207.04672) — el artículo de NLLB.
- [Post (2018). A Call for Clarity in Reporting BLEU Scores](https://aclanthology.org/W18-6319/) — por qué `sacrebleu` es la única forma correcta de reportar BLEU.
- [Popović (2015). chrF: character n-gram F-score for automatic MT evaluation](https://aclanthology.org/W15-3049/) — el artículo de chrF.
- [Guía de MT de Hugging Face](https://huggingface.co/docs/transformers/tasks/translation) — guía práctica de ajuste fino paso a paso.