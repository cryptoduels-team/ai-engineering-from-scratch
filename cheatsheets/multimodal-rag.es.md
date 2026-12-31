---
id: multimodal-rag
title: Multimodal and Vision-Native RAG
code: MV
subtitle: Representa páginas como imágenes, puntúa con MaxSim, combina modalidades y cita regiones con Python y TypeScript.
hue: 285
sources: phases/12-multimodal-ai/23-colpali-vision-native-rag, phases/12-multimodal-ai/24-multimodal-rag-cross-modal, phases/19-capstone-projects/04-multimodal-document-qa, projects/visual-evidence-library
source_hash: f1c3b60c3549aa6a
---

## Preguntas sobre documentos a partir de imágenes
type: architecture
from: phases/19-capstone-projects/04-multimodal-document-qa/docs/en.md

```arch
node | pdf | 1,1 | PDFs | renderizador de páginas, 180 DPI | client
node | emb | 2,1 | ColQwen2.5-v0.2 | ~2048 parches por página | model
node | prune | 3,1 | DocPruner | 50% de compresión | process
node | idx | 4,1 | Índice multi-vector | Vespa o Qdrant | store
node | query | 1,2 | Consulta | embeddings de tokens | client
node | ret | 2,2 | Recuperar top-k | MaxSim | process
node | vlm | 3,2 | Respondedor VLM | consulta + imágenes de página | model
node | view | 4,2 | Visor | cajas en la página fuente | client
edge | pdf | emb | imágenes de página
edge | emb | prune | parches
edge | prune | idx |
edge | query | ret |
edge | idx | ret | MaxSim
edge | ret | vlm | top-k páginas
edge | vlm | view | páginas + regiones citadas
```

## Tareas en el código
type: task-table
from: phases/12-multimodal-ai/23-colpali-vision-native-rag/code/main.py, phases/19-capstone-projects/04-multimodal-document-qa/code/main.py, phases/12-multimodal-ai/24-multimodal-rag-cross-modal/code/main.py, projects/visual-evidence-library/solution/main.py

| Tarea | Código |
|---|---|
| Puntúa una página | `maxsim(query_tokens, patches)` |
| Ordena páginas de ejemplo | `retrieve(query, pages, k=3)` |
| Poda parches | `doc_prune(patches, keep_fraction=0.5)` |
| Indexa con poda | `build_index(prune=True)` |
| Fusiona tres modalidades | `fuse([t, i, a], [0.3, 0.4, 0.3])` |
| Reintenta con baja confianza | `agentic_loop(query, confidence_floor=0.8)` |
| Valida un manifiesto | `validate_manifest(manifest, root)` |
| Busca regiones de texto | `search(assets, query, limit=20)` |

## Comparación de métodos
type: comparison
from: phases/12-multimodal-ai/23-colpali-vision-native-rag/docs/en.md

| Factor | ColPali | VisRAG | Text-RAG |
|---|---|---|---|
| Por página | $N_p$ vectores de parches | Un vector global | Uno por fragmento |
| Puntuación | MaxSim | Codificador dual | Coseno por fragmento |
| Paso OCR | Ninguno | Ninguno | OCR / pdftotext |
| Espacio | ~15x text-RAG tras PQ | Menor | ~150 kB/50 fragmentos |
| Exhaustividad | Alta | Menor | Pierde gráficos y tablas |
| Úsalo para | Calidad | Escala | Texto puro |

## Interacción tardía MaxSim
type: annotated-code
span: 1
lang: python
from: phases/19-capstone-projects/04-multimodal-document-qa/code/main.py

```python
def max_sim_score(query_tokens, doc_patches):
    total = 0.0
    for q in query_tokens:            # un vector por token de consulta
        best = -1e9
        for p in doc_patches:         # cada parche de la página
            s = dot(q, p)
            if s > best:
                best = s
        total += best                 # suma los máximos por token
    return total
idx = build_index(prune=True)         # DocPruner conserva el 50% de los parches
hits = idx.retrieve(q, k=3)           # lista de (Page, score)
```

## Fusión y reintentos del agente
type: flow
from: phases/12-multimodal-ai/24-multimodal-rag-cross-modal/code/main.py, phases/12-multimodal-ai/24-multimodal-rag-cross-modal/docs/en.md

1. **Separa**: "quiet" para audio, "vegan brunch" para texto y "natural light" para imágenes.
2. **text_retrieve**: calcula la fracción de palabras clave de la reseña que coinciden.
3. **image_retrieve**: vincula la consulta con etiquetas como `natural_light` y `airy`.
4. **audio_retrieve**: "quiet" da `1.0 - r.ambient_db / 80.0`. Si no, 0.5.
5. **fuse**: suma ponderada con pesos 0.3, 0.4, 0.3. `top_k` conserva 3.
6. **Umbral**: si el máximo no llega a `confidence_floor`, añade " bright windows low noise".
7. **Ronda 2**: fusiona otra vez con pesos 0.3, 0.5, 0.2.
8. **grounded_generate**: cita la reseña, las etiquetas y los dB ambientales de cada resultado.

## Ejecuta las lecciones y el proyecto
type: command-table
from: phases/19-capstone-projects/04-multimodal-document-qa/code/main.py, phases/19-capstone-projects/04-multimodal-document-qa/code/ts/README.md, phases/19-capstone-projects/04-multimodal-document-qa/code/ts/package.json, projects/visual-evidence-library/README.md
span: 2

| Comando | Qué hace |
|---|---|
| `python main.py` | Ejemplo de MaxSim con y sin poda |
| `npm start` | Prueba el visor con `--demo`. Devuelve 0 |
| `npm run serve` | Visor en 127.0.0.1. Si falta `PORT`, usa un puerto libre |
| `npm test` | Prueba datos de ejemplo, escape HTML y rutas |
| `python3 scripts/project_test.py visual-evidence-library --init my-visual-evidence-library` | Prepara el entorno de práctica |
| `python3 scripts/project_test.py visual-evidence-library --stage 1 --path my-visual-evidence-library` | Califica la etapa 1 |
| `python3 main.py --manifest ./fixtures/manifest.json --query "return dry seeds" --out ./visual-output` | Escribe index.html y evidence.json |
| `python3 demo.py` | Busca en los datos de ejemplo originales |

## Cuándo usar cada método
type: tips
from: phases/12-multimodal-ai/23-colpali-vision-native-rag/docs/en.md, phases/12-multimodal-ai/24-multimodal-rag-cross-modal/docs/en.md

- Usa ColPali o ColQwen2 para informes, artículos científicos, contratos y expedientes.
- Elige VisRAG si la velocidad de indexación y el espacio pesan más que la exhaustividad.
- Usa text-RAG para artículos de wiki, chats y archivos de millones de páginas.
- Usa text-RAG cuando la regulación exija texto OCR extraíble.
- Usa CLIP o SigLIP 2 para texto e imagen. Usa CLAP para texto y audio.
- Empieza por combinar puntuaciones. Usa MoE si una prueba A/B demuestra una mejora clara.

## Fórmulas y números
type: concepts
from: phases/12-multimodal-ai/23-colpali-vision-native-rag/docs/en.md, phases/19-capstone-projects/04-multimodal-document-qa/docs/en.md

- **MaxSim**: $\sum_i \max_j \cos(q_i, p_j)$ para los tokens de consulta y parches de página.
- **ColPali**: 50 * 729 * 128 * 4 bytes = ~18 MB sin comprimir, ~2.3 MB con PQ 8x.
- **text-RAG**: 50 fragmentos * 768 dimensiones * 4 bytes = ~150 kB.
- **PQ**: reduce el almacenamiento ~8x y conserva la similitud vectorial.
- **ViDoRe**: ColPali-v1 ~80% nDCG@5. Text-RAG ~50-60%.
- **ColQwen**: ~2048 embeddings de parches de dimensión 128 por página.
- **DocPruner**: 50% de compresión con < 0.5% de pérdida de exactitud.
- **Proyecto final**: 10k páginas, las 5 mejores al VLM, respuesta en menos de 2 s.

## Valores por defecto
type: defaults
from: phases/19-capstone-projects/04-multimodal-document-qa/code/main.py, phases/12-multimodal-ai/24-multimodal-rag-cross-modal/code/main.py, projects/visual-evidence-library/solution/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `EMB_DIM` | 16 | Vectores de parches simulados |
| `keep_fraction` | 0.5 | `doc_prune` guarda ≥1 |
| k de recuperación | 5 | Mejores páginas según MaxSim |
| `confidence_floor` | 0.8 | `main` pasa 0.7 |
| Límite de `search` | 20 | Entre 1 y 100 |
| `--query` | seed return | CLI de la biblioteca de evidencias |
| `--model` | local-vision-model | Con `--vision-image` |
| `--out` | visual-output | index.html y evidence.json |

## Errores del manifiesto y de la propuesta
type: troubleshooting
from: projects/visual-evidence-library/solution/main.py, projects/visual-evidence-library/README.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Asset IDs must be nonempty and unique | `id` vacío o repetido | Dale un id único |
| Image dimensions must be positive integers at most 20000 | `width` o `height` no válidos | Usa píxeles enteros |
| Asset must be an image inside the manifest directory | Ruta fuera de la raíz | Usa .svg/.png/.jpg en la raíz |
| Asset exceeds 5 MB | Archivo grande | Reduce la imagen |
| Bounding box lies outside the declared image dimensions | x + w o y + h excesivos | Corrige `bbox` |
| Model-proposed text needs explicit review before indexing | `reviewed` no es true | Revisa y pon reviewed=true |
| Vision extraction requires --provider-url, --width and --height | Faltan opciones | Indica las tres |
| Image bytes do not match the extension | Firma PNG o JPEG incorrecta | Corrige la extensión |

## Abreviaturas
type: glossary
from: phases/12-multimodal-ai/23-colpali-vision-native-rag/docs/en.md, phases/12-multimodal-ai/24-multimodal-rag-cross-modal/docs/en.md, phases/19-capstone-projects/04-multimodal-document-qa/docs/en.md

- **MaxSim**: suma la similitud máxima de cada token de la consulta.
- **ViDoRe**: Visual Document Retrieval Evaluation. Métrica nDCG@5.
- **PQ / OPQ**: cuantización por producto para comprimir vectores de parches.
- **VisRAG**: un VLM resume cada página en un vector.
- **M3DocRAG**: recupera páginas de varios documentos para razonar sobre ellas.
- **Fusión MoE**: una red elige expertos según la modalidad.
- **MuRAG**: artículo de 2022 que introdujo el RAG multimodal.
- **Región de evidencia**: rectángulo que delimita la respuesta en la página original.

## Preguntas
type: qa
from: phases/12-multimodal-ai/23-colpali-vision-native-rag/code/main.py, phases/12-multimodal-ai/23-colpali-vision-native-rag/docs/en.md, phases/12-multimodal-ai/24-multimodal-rag-cross-modal/docs/en.md, projects/visual-evidence-library/README.md

- **¿Por qué MaxSim?** Los parches irrelevantes alteran la media.
- **¿Cómo cito fuentes mixtas?** Texto `[1]`, imagen `[img 3]`, audio `[audio 2 at 0:34]`.
- **¿Cómo evaluar el RAG multimodal?** Exhaustividad (recall@k) por modalidad y exactitud de los k mejores resultados combinados.
- **¿Se usa OCR en la biblioteca?** No. Indexa las regiones de texto que recibe.
- **¿Qué mide la cobertura?** Fracción de términos que coinciden. No mide la confianza.