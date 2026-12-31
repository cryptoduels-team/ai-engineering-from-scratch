# Proyecto final 04 — Preguntas y respuestas sobre documentos multimodales (análisis visual de PDF, tablas y gráficos)

> La frontera del QA documental en 2026 se alejó del esquema de primero OCR y luego texto y avanzó hacia la late interaction con visión primero. ColPali, ColQwen2.5 y ColQwen3-omni tratan cada página PDF como una imagen, calculan sus embeddings con late interaction multivectorial y dejan que la consulta atienda directamente a los parches. En 10-K financieros, artículos científicos y notas manuscritas, este patrón supera al de OCR primero por un amplio margen. Construye el pipeline de extremo a extremo sobre 10k páginas y publica la comparación lado a lado frente al esquema de primero OCR y luego texto.

**Tipo:** Proyecto final
**Lenguajes:** Python (pipeline), TypeScript (UI del visor, esqueleto de recuperación)
**Prerrequisitos:** Fase 4 (visión por computadora), Fase 5 (NLP), Fase 7 (transformers), Fase 11 (ingeniería de LLM), Fase 12 (multimodal), Fase 17 (infraestructura)
**Fases ejercitadas:** P4 · P5 · P7 · P11 · P12 · P17
**Tiempo:** 30 horas

## Problema

Las empresas acumulan PDFs que los pipelines de OCR destrozan: 10-K escaneados con tablas rotadas, artículos científicos densos en ecuaciones, gráficos que solo tienen sentido como imágenes, anotaciones manuscritas. Tratarlos con texto primero supone perder la mitad de la señal. La respuesta de 2026 es la recuperación multivectorial con late interaction sobre imágenes de página en crudo. ColPali (Illuin Tech) la introdujo; ColQwen2.5-v0.2 y ColQwen3-omni elevaron la precisión. En ViDoRe v3, la recuperación con visión primero supera al esquema de primero OCR y luego texto por márgenes significativos — y la brecha se amplía en gráficos, tablas y escritura a mano.

El compromiso es entre almacenamiento y latencia. Un embedding de ColQwen son ~2048 vectores de parche por página, no un único vector de 1024 dimensiones. El almacenamiento en crudo se dispara. DocPruner (2026) aporta una poda del 50% sin pérdida de precisión medible. Indexarás 10k páginas, medirás nDCG@5 en ViDoRe v3, servirás respuestas en menos de 2 segundos y compararás directamente contra una línea base de primero OCR y luego texto.

## Concepto

En la late interaction, cada token de la consulta se puntúa contra cada token de parche, y se suma la puntuación máxima por token de consulta. Obtienes coincidencias de grano fino sin necesidad de un único vector agregado. Un índice multivectorial (Vespa, Qdrant multivector o AstraDB) almacena los embeddings por parche y ejecuta MaxSim en el momento de la recuperación.

El componente que responde es un modelo de visión y lenguaje que recibe la consulta más las top-k páginas recuperadas como imágenes y redacta una respuesta con regiones de evidencia (cuadros delimitadores o referencias de página). Qwen3-VL-30B, Gemini 2.5 Pro e InternVL3 son las opciones de frontera en 2026. Para ecuaciones y notación científica, se intercala un respaldo de OCR (Nougat, dots.ocr) como canal de texto opcional.

La evaluación es una matriz bidimensional. Un eje: tipo de contenido (párrafos de texto plano, tablas densas, gráficos de barras/líneas, notas manuscritas, ecuaciones). Otro eje: enfoque de recuperación (late interaction con visión primero vs primero OCR y luego texto vs híbrido). Cada celda recibe nDCG@5 y precisión de respuesta. El informe es el entregable.

## Arquitectura

```
PDFs -> renderizador de páginas (PyMuPDF, 180 DPI)
           |
           v
  ColQwen2.5-v0.2 embed (multivector por página, ~2048 parches)
           |
           +------> compresión DocPruner 50%
           |
           v
   índice multivector (Vespa o Qdrant multivector)
           |
query ----+----> recuperar top-k páginas (MaxSim)
           |
           v
  Modelo VLM de respuesta: Qwen3-VL-30B | Gemini 2.5 Pro | InternVL3
    entradas: consulta + imágenes de las top-k páginas + texto OCR opcional
           |
           v
  respuesta con números de página citados + regiones de evidencia
           |
           v
  Visor Streamlit / Next.js: cuadros resaltados sobre la página fuente
```

## Stack

- Renderizado de páginas: PyMuPDF (fitz) a 180 DPI, normalizado a orientación vertical
- Modelo de late interaction: ColQwen2.5-v0.2 o ColQwen3-omni (equipo vidore en Hugging Face)
- Índice: Vespa con campo multivectorial, o Qdrant multivector, o AstraDB con MaxSim
- Poda: política DocPruner 2026 (conservar los parches de alta varianza, compresión del 50% con < 0.5% de pérdida de precisión)
- Respaldo OCR (ecuaciones / tablas densas): dots.ocr o Nougat
- Modelo VLM de respuesta: Qwen3-VL-30B autoalojado o Gemini 2.5 Pro alojado; InternVL3 como respaldo
- Evaluación: benchmark ViDoRe v3, M3DocVQA para razonamiento multipágina
- UI del visor: Next.js 15 con superposición de canvas para las regiones de evidencia

```figure
ce-late-interaction
```

## Constrúyelo

1. **Ingesta.** Recorre un corpus de 10k páginas PDF entre 10-K, artículos científicos y documentos escaneados. Renderiza cada página a un PNG de 1536x2048. Persiste `{doc_id, page_num, image_path}`.

2. **Embeddings.** Ejecuta ColQwen2.5-v0.2 sobre cada imagen de página. Forma de salida: ~2048 embeddings de parche de dimensión 128. Aplica DocPruner para conservar la mitad de mayor señal. Escribe en el campo multivectorial de Vespa o en Qdrant multivector.

3. **Consulta.** Para cada consulta entrante, calcula los embeddings con la torre de consulta (embeddings a nivel de token). Ejecuta MaxSim contra el índice: para cada token de la consulta, toma el producto punto máximo entre los embeddings de parche de la página y suma. Devuelve las top-k páginas.

4. **Síntesis.** Llama a Qwen3-VL-30B con la consulta y las imágenes de las top-5 páginas. Prompt: "Responde usando únicamente las páginas proporcionadas. Cita cada afirmación por (doc_id, page) y nombra la región (figura, tabla, párrafo)."

5. **Regiones de evidencia.** Postprocesa la respuesta para extraer las regiones citadas. Si el VLM emite cuadros delimitadores (Qwen3-VL lo hace), represéntalos como superposiciones en el visor.

6. **Respaldo OCR.** Para las páginas identificadas como densas en ecuaciones (heurística sobre la varianza de la imagen), ejecuta Nougat o dots.ocr y pasa el texto OCR como un canal adicional junto a la imagen.

7. **Evaluación.** Ejecuta ViDoRe v3 (nDCG@5 de recuperación) y M3DocVQA (precisión de QA multipágina). Ejecuta también el pipeline de primero OCR y luego texto sobre el mismo corpus con el mismo sintetizador. Produce una matriz de tipo de contenido × enfoque.

8. **UI.** Primero un prototipo en Streamlit; visor de producción en Next.js 15 con superposición de regiones de evidencia página por página.

## Úsalo

```
$ doc-qa ask "what was the 2024 operating margin change for segment EMEA?"
[retrieve]   top-5 pages in 320ms (ColQwen2.5, MaxSim, Vespa)
[synth]      qwen3-vl-30b, 1.4s, cited (form-10k-2024, p. 88) + (..., p. 92)
answer:
  EMEA operating margin moved from 18.2% to 16.8%, a 140bp decline.
  cited: 10-K-2024.pdf p.88 (Table 4, Segment Operating Margin)
         10-K-2024.pdf p.92 (MD&A, Operating Performance)
[viewer]     open with highlighted bounding boxes overlaid on p.88 Table 4
```

## Entrégalo

`outputs/skill-doc-qa.md` describe el entregable: un sistema de QA de documentos multimodal con visión primero, ajustado a un corpus específico y evaluado en ViDoRe v3 frente a una línea base de primero OCR y luego texto.

| Peso | Criterio | Cómo se mide |
|:-:|---|---|
| 25 | Precisión en ViDoRe v3 / M3DocVQA | Números del benchmark frente a la línea base de OCR-texto y al leaderboard publicado |
| 20 | Anclaje de regiones de evidencia | Fracción de las regiones citadas que realmente contienen el tramo de la respuesta |
| 20 | Ingeniería de almacenamiento y latencia | Tasa de compresión de DocPruner, p95 del índice, p95 de la respuesta |
| 20 | Razonamiento multipágina | Precisión en un conjunto multipágina de 100 preguntas etiquetado a mano |
| 15 | UX de inspección de la fuente | Claridad del visor, fidelidad de las superposiciones, herramientas de comparación lado a lado |
| **100** | | |

## Ejercicios

1. Mide ColQwen2.5-v0.2 vs ColQwen3-omni en el mismo corpus. ¿Qué páginas acierta uno y falla el otro? Añade una etiqueta de "clase de contenido" al índice para enrutar por tipo.

2. Poda los embeddings de forma agresiva (75%, 90%). Encuentra el acantilado de compresión: el punto donde el nDCG@5 de ViDoRe cae por debajo de la línea base OCR.

3. Construye un híbrido: ejecuta en paralelo el pipeline de primero OCR y luego texto y ColQwen, fusiona con RRF y reordena con un cross-encoder. ¿Supera el híbrido a cada uno por separado? ¿Dónde ayuda más?

4. Sustituye Qwen3-VL-30B por un VLM más pequeño (Qwen2.5-VL-7B). Mide la curva de precisión por dólar.

5. Añade soporte para notas manuscritas. Renderiza el corpus de escritura a mano, calcula embeddings con ColQwen y mide la recuperación. Compara contra un pipeline de OCR de escritura a mano.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|------------------------|
| Late interaction | "Recuperación estilo ColPali" | Cada token de la consulta se puntúa de forma independiente contra los parches de la página; MaxSim agrega |
| Multi-vector | "Embedding por parche" | Cada documento tiene muchos vectores, no un único vector agregado |
| MaxSim | "Puntuación de late interaction" | Para cada token de la consulta, toma la similitud máxima sobre los vectores del documento; suma |
| DocPruner | "Compresión de parches" | Poda de 2026 que conserva el 50% de los parches con pérdida de precisión insignificante |
| ViDoRe v3 | "Benchmark de recuperación documental" | El estándar de 2026 para medir la recuperación de documentos visuales |
| Región de evidencia | "Cuadro delimitador citado" | Un bbox en la página de origen que localiza el tramo de la respuesta |
| Respaldo OCR | "Canal de ecuaciones" | Pipeline de texto que se usa junto a la visión en páginas densas en ecuaciones o tablas |

## Lecturas adicionales

- [Repositorio de ColPali (Illuin Tech)](https://github.com/illuin-tech/colpali) — referencia de recuperación documental con late interaction
- [Artículo de ColPali (arXiv:2407.01449)](https://arxiv.org/abs/2407.01449) — el artículo fundacional del método
- [Familia ColQwen en Hugging Face](https://huggingface.co/vidore) — checkpoints listos para producción
- [M3DocRAG (Adobe)](https://arxiv.org/abs/2411.04952) — línea base de RAG multimodal multipágina
- [Tutorial multivectorial de Vespa](https://docs.vespa.ai/en/colpali.html) — stack de serving de referencia
- [Soporte multivectorial de Qdrant](https://qdrant.tech/documentation/concepts/vectors/#multivectors) — índice alternativo
- [AstraDB multivectorial](https://docs.datastax.com/en/astra-db-serverless/databases/vector-search.html) — índice administrado alternativo
- [Nougat OCR](https://github.com/facebookresearch/nougat) — respaldo OCR con soporte de ecuaciones