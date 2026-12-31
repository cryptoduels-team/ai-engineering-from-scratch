# ColPali y RAG nativo de visión para documentos

> El RAG tradicional convierte PDFs en texto, divide en chunks, calcula embeddings de los chunks y almacena vectores. Cada paso pierde señal: el OCR descarta los datos de los gráficos, el chunking rompe las filas de las tablas, los embeddings de texto ignoran las figuras. ColPali (Faysse et al., julio de 2024) planteó la pregunta más simple: ¿para qué extraer texto? Calcular el embedding de la imagen de la página directamente con PaliGemma, usar interacción tardía al estilo ColBERT para la recuperación y conservar toda la señal de layout, figuras, fuentes y formato que el documento contiene. Benchmarks publicados: 20-40% más de precisión end-to-end que text-RAG en documentos visualmente ricos. ColQwen2, ColSmol y VisRAG extendieron el patrón. Esta lección lee la tesis del RAG nativo de visión y construye un pequeño indexador tipo ColPali.

**Tipo:** Construir
**Lenguajes:** Python (stdlib, indexador multi-vector + scorer MaxSim), TypeScript
**Prerrequisitos:** Fase 11 (LLM Engineering — fundamentos de RAG), Fase 12 · 05 (LLaVA)
**Tiempo:** ~180 minutos

## Objetivos de aprendizaje

- Explicar la diferencia entre la recuperación con bi-encoder (un vector por documento) y la recuperación por interacción tardía (muchos vectores por documento).
- Describir la operación MaxSim de ColBERT y cómo ColPali la generaliza desde tokens de texto a parches de imagen.
- Construir un pequeño indexador tipo ColPali: página → embeddings de parches → MaxSim sobre embeddings de términos de la consulta → páginas top-k.
- Comparar ColPali + generador Qwen2.5-VL frente a text-RAG + GPT-4 en un caso de uso de facturas / informes financieros.

## El problema

Text-RAG sobre PDFs desecha la mayor parte del documento. El crecimiento de ingresos del Q3 de un informe financiero suele estar en un gráfico; los hallazgos de un informe médico están en imágenes anotadas; el bloque de firmas de un contrato legal es un hecho de layout, no un hecho de texto.

El pipeline de text-RAG:

1. PDF → texto vía OCR / pdftotext.
2. Texto → chunks de 300-500 tokens.
3. Chunk → embedding con bi-encoder (un vector).
4. Consulta del usuario → embedding → similitud coseno → chunks top-k.
5. Chunks + consulta → LLM.

Cinco pasos con pérdida. Gráficos no capturados. Tablas rotas entre chunks. El layout multi-columna se aplana. Las anotaciones de las figuras desaparecen.

La solución de ColPali: saltarse el OCR, calcular el embedding de la imagen de la página directamente. Usar interacción tardía al estilo ColBERT para la recuperación, de modo que el modelo pueda atender a parches de grano fino en el momento de la consulta.

## El concepto

### ColBERT (2020)

ColBERT (Khattab & Zaharia, arXiv:2004.12832) es un método de recuperación de texto. En lugar de un vector por documento, produce un vector por token. En el momento de la consulta:

- Los tokens de la consulta obtienen sus propios embeddings ($N_q$ vectores).
- Los tokens del documento obtienen embeddings ($N_d$ vectores, típicamente cacheados).
- Puntuación = suma, sobre los tokens de consulta, del máximo sobre los tokens de documento de la similitud coseno: $\sum_i \max_j \cos(q_i, d_j)$.

Esta es la operación MaxSim. Cada token de consulta "elige" el token del documento que mejor coincide. La puntuación final es la suma.

Pros: recall fuerte, maneja semántica a nivel de término. Contras: $N_d$ vectores por documento, almacenamiento costoso.

### ColPali

ColPali (Faysse et al., arXiv:2407.01449) aplica el patrón de ColBERT a imágenes.

- Cada página es codificada por PaliGemma (ViT + lenguaje) en embeddings de parches: $N_p$ vectores por página.
- Cada consulta del usuario (texto) se codifica en embeddings de tokens de consulta: $N_q$ vectores.
- Puntuación = $\sum_i \max_j \cos(q_i, p_j)$, es decir, MaxSim sobre los tokens de texto de la consulta y los parches de imagen de la página.
- Recuperar las páginas top-k por puntuación total.

En el momento de ingesta de documentos: calcular el embedding de cada página con PaliGemma y almacenar todos los embeddings de parches. En el momento de la consulta: calcular el embedding de los tokens de la consulta, computar MaxSim contra todos los embeddings de página almacenados y devolver las páginas top-k.

Pros: supera a text-RAG end-to-end por 20-40% en documentos visualmente ricos. Cada vector de parche captura layout y contenido local.

Contras: $N_p$ parches × flotantes de 4 bytes × vectores de $D$ dimensiones por página = el almacenamiento crece rápido. Mitigado por la cuantización PQ / OPQ.

### ColQwen2 y ColSmol

ColQwen2 (illuin-tech, 2024-2025) sustituye PaliGemma por Qwen2-VL. Mejor encoder base, mejor recuperación.

ColSmol es la variante de menor escala para uso local / edge. Un retriever ColSmol de ~1B de parámetros corre en una GPU de consumo.

### VisRAG

VisRAG (Yu et al., arXiv:2410.10594) es una variante distinta: en lugar de MaxSim sobre parches, reduce cada página mediante pooling a un único vector con un VLM y luego recupera con bi-encoder. Indexación más rápida + almacenamiento menor, recall más débil.

El compromiso calidad-costo: ColPali para calidad, VisRAG para escala.

### M3DocRAG

M3DocRAG (Cho et al., arXiv:2411.04952) extiende la recuperación multi-modal al razonamiento multi-página y multi-documento. Recupera páginas a través de documentos y compone un contexto multi-página para el VLM.

### ViDoRe — el benchmark

El benchmark acompañante de ColPali. Visual Document Retrieval Evaluation. Las tareas incluyen informes financieros, artículos científicos, documentos administrativos, registros médicos, manuales. Métrica: nDCG@5.

ColPali-v1 alcanza ~80% de nDCG@5 en ViDoRe; text-RAG sobre los mismos documentos alcanza ~50-60%.

### El pipeline RAG end-to-end

Para un RAG nativo de visión:

1. Ingesta: PDF → imágenes de página → codificación con PaliGemma → almacenar todos los embeddings de parches.
2. Consulta: texto del usuario → embeddings de tokens de consulta → MaxSim contra todas las páginas indexadas → páginas top-k.
3. Generación: imágenes de las páginas top-k + consulta → VLM (Qwen2.5-VL o Claude) → respuesta.

Sin OCR en ningún punto. Figuras, gráficos, fuentes y layout fluyen todos hacia la respuesta.

### Cálculo de almacenamiento

Un informe financiero de 50 páginas con 729 parches por página y embeddings de 128 dimensiones:

- ColPali: 50 * 729 * 128 * 4 bytes = ~18 MB en bruto, ~2.3 MB tras PQ de 8x.
- Text-RAG: 50 chunks * 768 dimensiones * 4 bytes = ~150 kB.

ColPali ocupa ~120x más almacenamiento por documento en bruto. A escala, 8x de OPQ / PQ lo reduce a ~15x, normalmente tolerable.

### Cuando text-RAG sigue ganando

- Documentos de texto puro sin señal de layout (artículos de wiki, logs de chat). Text-RAG es más simple y más barato de almacenar.
- Archivos de varios millones de páginas donde el almacenamiento domina el costo.
- Requisitos regulatorios estrictos que exigen texto OCR extraíble junto con la recuperación.

Para todo lo demás en 2026 — informes financieros, artículos científicos, contratos legales, registros médicos, documentación de UX — el RAG nativo de visión gana.

```figure
mm-maxsim
```

## Úsalo

`code/main.py`:

- Encoder de parches de juguete: mapea una "página" (pequeña rejilla de vectores de características) a un arreglo de embeddings de parches.
- Scorer MaxSim: calcula la puntuación al estilo ColBERT entre un conjunto de embeddings de tokens de consulta y un conjunto de parches de una página.
- Indexa 5 páginas de juguete, ejecuta 3 consultas, devuelve top-k con puntuaciones.

## Lánzalo

Esta lección produce `outputs/skill-vision-rag-designer.md`. Dado un proyecto de RAG documental, elige ColPali / ColQwen2 / VisRAG / text-RAG y dimensiona el almacenamiento.

## Ejercicios

1. Un informe anual de 200 páginas con 729 parches por página, embeddings de 128 dimensiones, flotantes de 4 bytes. Calcula el almacenamiento en bruto y el almacenamiento comprimido con PQ (8x).

2. MaxSim es $\sum_i \max_j \cos(q_i, p_j)$. ¿Qué captura esta suma que una simple similitud promedio no captura?

3. ColPali indexa las páginas como conjuntos de parches. ¿Qué cambia si en su lugar indexamos a nivel de palabra (como hace ColBERT)? ¿Qué compromisos implica?

4. Diseña el pipeline end-to-end para un corpus de 1M de páginas con un presupuesto de latencia de 500ms por consulta. Elige ColQwen2 / VisRAG y justifica.

5. Lee M3DocRAG (arXiv:2411.04952). Describe el patrón de atención multi-página y en qué se diferencia de la recuperación de ColPali de una sola página.

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|-----------------|------------------------|
| Interacción tardía | "Al estilo ColBERT" | Recuperación que usa embeddings por token o por parche + MaxSim, no un único vector de documento |
| MaxSim | "Máximo sobre parches" | Para cada token de consulta, elegir el token del documento con mayor similitud; sumar a lo largo de la consulta |
| Bi-encoder | "Vector único" | Un vector por documento; más rápido pero pierde granularidad |
| Multi-vector | "Muchos vectores por documento" | Almacenar $N_p$ vectores por documento / página; el costo de almacenamiento crece pero el recall mejora |
| Patch embedding | "Característica de página" | Un vector por parche de imagen de un encoder VLM, cacheado por página |
| ViDoRe | "Bench de documentos visuales" | La suite de benchmarks de ColPali para recuperación de documentos visuales |
| Cuantización PQ | "Cuantización de producto" | Compresión que mantiene la similitud de vectores mientras reduce el almacenamiento ~8x |

## Lecturas adicionales

- [Faysse et al. — ColPali (arXiv:2407.01449)](https://arxiv.org/abs/2407.01449)
- [Khattab & Zaharia — ColBERT (arXiv:2004.12832)](https://arxiv.org/abs/2004.12832)
- [Yu et al. — VisRAG (arXiv:2410.10594)](https://arxiv.org/abs/2410.10594)
- [Cho et al. — M3DocRAG (arXiv:2411.04952)](https://arxiv.org/abs/2411.04952)
- [illuin-tech/colpali GitHub](https://github.com/illuin-tech/colpali)