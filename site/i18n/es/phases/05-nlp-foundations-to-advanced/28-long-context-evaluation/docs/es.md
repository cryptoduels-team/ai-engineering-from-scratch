# Evaluación de contexto largo — NIAH, RULER, LongBench, MRCR

> Gemini 3 Pro anuncia 10M tokens de contexto. Con 1M tokens, el MRCR de 8 agujas cae al 26.3%. Lo anunciado ≠ lo utilizable. La evaluación de contexto largo te indica la capacidad real del modelo sobre el que vas a producción.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 5 · 13 (Respuesta a preguntas), Fase 5 · 23 (Estrategias de chunking)
**Tiempo:** ~60 minutos

## El problema

Tienes un contrato de 200 páginas. El modelo afirma tener un contexto de 1M tokens. Pegas el contrato y preguntas: "¿Cuál es la cláusula de terminación?" El modelo responde — pero responde desde la portada, porque la cláusula de terminación está a 120k tokens de profundidad, más allá de donde el modelo realmente atiende.

Esta es la brecha de capacidad de contexto de 2026. Las fichas técnicas dicen 1M o 10M. La realidad dice que 60-70% de eso es utilizable, y "utilizable" depende de la tarea.

- **Recuperación (una sola aguja en el pajar):** casi perfecta hasta el máximo anunciado en los modelos de frontera.
- **Multi-hop / agregación:** se degrada bruscamente pasado ~128k en la mayoría de los modelos.
- **Razonamiento sobre hechos dispersos:** la primera tarea en fallar.

La evaluación de contexto largo mide estos ejes. Esta lección nombra los benchmarks, qué mide cada uno realmente, y cómo construir una prueba de agujas personalizada para tu dominio.

## El concepto

![Evaluación de contexto largo: referencia NIAH, tareas de RULER y evaluación integral de LongBench](../assets/long-context-eval.svg)

**Needle-in-a-Haystack (NIAH, 2023).** Coloca un hecho ("la palabra mágica es piña") a una profundidad controlada dentro de un contexto largo. Pide al modelo que lo recupere. Barre profundidad × longitud. El benchmark original de contexto largo. Los modelos de frontera hoy lo saturan; es una línea base necesaria pero no suficiente.

**RULER (Nvidia, 2024).** 13 tipos de tareas en 4 categorías: recuperación (clave única / multi-clave / multi-valor), trazado multi-hop (seguimiento de variables), agregación (frecuencia de palabras comunes), QA. Longitud de contexto configurable (de 4k a 128k+). Revela modelos que saturan NIAH pero fallan en multi-hop. En el lanzamiento de 2024, solo la mitad de 17 modelos que declaraban contexto de 32k+ mantuvo la calidad a 32k.

**LongBench v2 (2024).** 503 preguntas de opción múltiple, contextos de 8k-2M palabras, seis categorías de tareas: QA de documento único, QA de múltiples documentos, aprendizaje en contexto largo, diálogo largo, repositorio de código, datos estructurados largos. El benchmark de producción para el comportamiento de contexto largo en el mundo real.

**MRCR (Multi-Round Coreference Resolution).** Coreferencia multiturno a escala. Variantes de 8, 24 y 100 agujas. Expone cuántos hechos puede manejar simultáneamente un modelo antes de que la atención se degrade.

**NoLiMa.** "Aguja no léxica." La aguja y la consulta no comparten solapamiento literal; la recuperación requiere un paso de razonamiento semántico. Más difícil que NIAH.

**HELMET.** Concatena muchos documentos y hace una pregunta sobre uno cualquiera de ellos. Prueba la atención selectiva.

**BABILong.** Incrusta cadenas de razonamiento bAbI dentro de pajares irrelevantes. Prueba el razonamiento dentro del pajar, no solo la recuperación.

### Qué reportar realmente

- **Ventana de contexto anunciada.** El número de la ficha técnica.
- **Longitud efectiva de recuperación.** NIAH superado en algún umbral (p. ej., 90%).
- **Longitud efectiva de razonamiento.** Multi-hop o agregación superados en ese umbral.
- **Curva de degradación.** Exactitud vs longitud de contexto, graficada por tipo de tarea.

Dos números para tu ficha técnica: la longitud efectiva de recuperación y la longitud efectiva de razonamiento. Normalmente la longitud efectiva de razonamiento es el 25-50% de la ventana anunciada.

```figure
gx-niah-decay
```

## Constrúyelo

### Paso 1: un NIAH personalizado para tu dominio

Véase `code/main.py`. El esqueleto:

```python
def build_haystack(filler_text, needle, depth_ratio, total_tokens):
    if not (0.0 <= depth_ratio <= 1.0):
        raise ValueError(f"depth_ratio must be in [0, 1], got {depth_ratio}")
    if total_tokens <= 0:
        raise ValueError(f"total_tokens must be positive, got {total_tokens}")

    filler_tokens = tokenize(filler_text)
    needle_tokens = tokenize(needle)
    if not filler_tokens:
        raise ValueError("filler_text produced no tokens")

    # Repite el texto de relleno hasta completar la longitud necesaria del contexto.
    body_len = max(total_tokens - len(needle_tokens), 0)
    while len(filler_tokens) < body_len:
        filler_tokens = filler_tokens + filler_tokens
    filler_tokens = filler_tokens[:body_len]

    insert_at = min(int(body_len * depth_ratio), body_len)
    haystack = filler_tokens[:insert_at] + needle_tokens + filler_tokens[insert_at:]
    return " ".join(haystack)


def score_niah(model, haystack, question, expected):
    answer = model.complete(f"Context: {haystack}\nQ: {question}\nA:", max_tokens=50)
    return 1 if expected.lower() in answer.lower() else 0
```

Barre `depth_ratio` ∈ {0, 0.25, 0.5, 0.75, 1.0} × `total_tokens` ∈ {1k, 4k, 16k, 64k}. Grafica el mapa de calor. Esa es la ficha NIAH de tu modelo objetivo.

### Paso 2: una variante de múltiples agujas

```python
def build_multi_needle(filler, needles, total_tokens):
    depths = [0.1, 0.4, 0.7]
    chunks = [filler[:int(total_tokens * 0.1)]]
    for depth, needle in zip(depths, needles):
        chunks.append(needle)
        next_chunk = filler[int(total_tokens * depth): int(total_tokens * (depth + 0.3))]
        chunks.append(next_chunk)
    return " ".join(chunks)
```

Preguntas como "¿Cuáles son las tres palabras mágicas?" exigen recuperar las tres. El éxito con una sola aguja no predice el éxito con múltiples agujas.

### Paso 3: trazado de variables multi-hop (estilo RULER)

```python
haystack = """X1 = 42. ... (filler) ... X2 = X1 + 10. ... (filler) ... X3 = X2 * 2."""
question = "What is X3?"
```

La respuesta requiere encadenar tres asignaciones. Los modelos de frontera a 128k suelen caer aquí a 50-70% de exactitud.

### Paso 4: LongBench v2 en tu stack

```python
from datasets import load_dataset
longbench = load_dataset("THUDM/LongBench-v2")

def eval_model_on_longbench(model, subset="single-doc-qa"):
    tasks = [x for x in longbench["test"] if x["task"] == subset]
    correct = 0
    for x in tasks:
        answer = model.complete(x["context"] + "\n\nQ: " + x["question"], max_tokens=20)
        if normalize(answer) == normalize(x["answer"]):
            correct += 1
    return correct / len(tasks)
```

Reporta la exactitud por categoría. Las puntuaciones agregadas ocultan grandes diferencias a nivel de tarea.

## Errores comunes

- **Evaluación solo con NIAH.** Pasar NIAH con 1M tokens no dice nada sobre multi-hop. Ejecuta siempre RULER o una prueba multi-hop personalizada.
- **Muestreo uniforme de profundidad.** Muchas implementaciones solo prueban depth=0.5. Prueba depth=0, 0.25, 0.5, 0.75, 1.0 — el efecto de "lost in the middle" es real.
- **Solapamiento léxico con el relleno.** Si la aguja comparte palabras clave con el relleno, la recuperación se vuelve trivial. Usa agujas sin solapamiento al estilo NoLiMa.
- **Ignorar la latencia.** Los prompts de 1M tokens tardan 30-120 segundos en prefill. Mide el time-to-first-token junto con la exactitud.
- **Números auto-reportados por los proveedores.** OpenAI, Google y Anthropic publican sus propias puntuaciones. Vuelve a ejecutar de forma independiente en tu caso de uso.

## Úsalo

El stack de 2026:

| Situación | Benchmark |
|-----------|-----------|
| Comprobación rápida de sanidad | NIAH personalizado a 3 profundidades × 3 longitudes |
| Selección de modelo para producción | RULER (13 tareas) a tu longitud objetivo |
| Calidad de QA en el mundo real | Subconjunto de QA de documento único de LongBench v2 |
| Razonamiento multi-hop | BABILong o trazado de variables personalizado |
| Conversacional / diálogo | MRCR de 8 agujas a tu longitud objetivo |
| Regresión por actualización de modelo | Harness fijo interno de NIAH + RULER, ejecutado con cada modelo nuevo |

Regla de oro para producción: nunca confíes en una ventana de contexto hasta que tengas NIAH + 1 tarea de razonamiento a tu longitud prevista.

## Ponlo en producción

Guarda como `outputs/skill-long-context-eval.md`:

```markdown
---
name: long-context-eval
description: Diseña una batería de evaluación de contexto largo para un modelo y un caso de uso dados.
version: 1.0.0
phase: 5
lesson: 28
tags: [nlp, long-context, evaluation]
---

Dados un modelo objetivo, una longitud de contexto objetivo y un caso de uso, devuelves:

1. Pruebas. Rejilla de profundidad × longitud de NIAH; RULER multi-salto; tarea propia del dominio.
2. Muestreo. Profundidades 0, 0.25, 0.5, 0.75, 1.0 en cada longitud.
3. Métricas. Tasa de éxito de recuperación; tasa de éxito de razonamiento; tiempo hasta el primer token; coste por consulta.
4. Corte. Longitud efectiva de recuperación (90% de éxito) y longitud efectiva de razonamiento (70% de éxito). Informa de ambas.
5. Regresión. Arnés fijo, reejecutar en cada actualización del modelo, mostrar las diferencias.

Rechaza fiarte solo de la ventana de contexto de la ficha del modelo. Rechaza la evaluación solo con NIAH para cualquier carga de trabajo multi-salto. Rechaza las puntuaciones de contexto largo autodeclaradas por el proveedor como evidencia independiente.
```

## Ejercicios

1. **Fácil.** Construye un NIAH con 3 profundidades (0.25, 0.5, 0.75) × 3 longitudes (1k, 4k, 16k). Ejecútalo en cualquier modelo. Grafica la tasa de éxito como un mapa de calor 3×3.
2. **Intermedio.** Añade una variante de 3 agujas. Mide la recuperación de las 3 a cada longitud. Compárala con la tasa de éxito de una sola aguja a la misma longitud.
3. **Difícil.** Construye una tarea de trazado de variables (X1 → X2 → X3, con 3 saltos) incrustada en 64k de relleno. Mide la exactitud en 3 modelos de frontera. Reporta la longitud efectiva de razonamiento por modelo.

## Términos clave

| Término | Lo que la gente dice | Lo que significa en realidad |
|------|-----------------|-----------------------|
| NIAH | Aguja en el pajar | Planta un hecho en relleno y pide al modelo que lo recupere. |
| RULER | NIAH con esteroides | 13 tipos de tareas entre recuperación / multi-hop / agregación / QA. |
| Contexto efectivo | La capacidad real | Longitud a la que la exactitud se mantiene por encima del umbral. |
| Lost in the middle | Sesgo de profundidad | Los modelos prestan menos atención al contenido del centro de las entradas largas. |
| Multi-needle | Muchos hechos a la vez | Múltiples agujas plantadas; prueba el manejo simultáneo de la atención, no solo la recuperación. |
| MRCR | Coreferencia multi-ronda | Coreferencia de 8, 24 o 100 agujas; expone la saturación de la atención. |
| NoLiMa | Aguja no léxica | La aguja y la consulta no comparten tokens literales; requiere razonamiento. |

## Lecturas adicionales

- [Kamradt (2023). Needle in a Haystack analysis](https://github.com/gkamradt/LLMTest_NeedleInAHaystack) — el repositorio original de NIAH.
- [Hsieh et al. (2024). RULER: What's the Real Context Size of Your Long-Context LMs?](https://arxiv.org/abs/2404.06654) — el benchmark multitarea.
- [Bai et al. (2024). LongBench v2](https://arxiv.org/abs/2412.15204) — la evaluación de contexto largo del mundo real.
- [Modarressi et al. (2024). NoLiMa: Non-lexical needles](https://arxiv.org/abs/2404.06666) — agujas más difíciles.
- [Kuratov et al. (2024). BABILong](https://arxiv.org/abs/2406.10149) — razonamiento dentro del pajar.
- [Liu et al. (2024). Lost in the Middle: How Language Models Use Long Contexts](https://arxiv.org/abs/2307.03172) — el artículo del sesgo de profundidad.