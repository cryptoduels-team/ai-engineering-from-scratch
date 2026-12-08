---
id: multimodal-rag
title: Multimodal and Vision-Native RAG
code: MV
subtitle: Embed page images, score with MaxSim, fuse modalities, cite evidence regions. Python and TypeScript from the lessons.
hue: 285
sources: phases/12-multimodal-ai/23-colpali-vision-native-rag, phases/12-multimodal-ai/24-multimodal-rag-cross-modal, phases/19-capstone-projects/04-multimodal-document-qa, projects/visual-evidence-library
source_hash: f1c3b60c3549aa6a
---

## Pipeline vision-first de document QA
type: architecture
from: phases/19-capstone-projects/04-multimodal-document-qa/docs/en.md

```arch
node | pdf | 1,1 | PDFs | page renderer, 180 DPI | client
node | emb | 2,1 | ColQwen2.5-v0.2 | ~2048 patches per page | model
node | prune | 3,1 | DocPruner | 50% compression | process
node | idx | 4,1 | Multi-vector index | Vespa or Qdrant | store
node | query | 1,2 | Query | token embeddings | client
node | ret | 2,2 | Retrieve top-k | MaxSim | process
node | vlm | 3,2 | VLM answerer | query + page images | model
node | view | 4,2 | Viewer | boxes on source page | client
edge | pdf | emb | page images
edge | emb | prune | patches
edge | prune | idx |
edge | query | ret |
edge | idx | ret | MaxSim
edge | ret | vlm | top-k pages
edge | vlm | view | cited pages + regions
```

## Tareas en el código
type: task-table
from: phases/12-multimodal-ai/23-colpali-vision-native-rag/code/main.py, phases/19-capstone-projects/04-multimodal-document-qa/code/main.py, phases/12-multimodal-ai/24-multimodal-rag-cross-modal/code/main.py, projects/visual-evidence-library/solution/main.py

| Tarea | Código |
|---|---|
| Pontúa una página | `maxsim(query_tokens, patches)` |
| Rank de páginas toy | `retrieve(query, pages, k=3)` |
| Poda patches | `doc_prune(patches, keep_fraction=0.5)` |
| Indexa con poda | `build_index(prune=True)` |
| Fusiona tres modalidades | `fuse([t, i, a], [0.3, 0.4, 0.3])` |
| Reintenta con baja confianza | `agentic_loop(query, confidence_floor=0.8)` |
| Verifica un manifest | `validate_manifest(manifest, root)` |
| Busca regiones de texto | `search(assets, query, limit=20)` |

## Corre las lecciones y el proyecto
type: command-table
from: phases/19-capstone-projects/04-multimodal-document-qa/code/main.py, phases/19-capstone-projects/04-multimodal-document-qa/code/ts/README.md, phases/19-capstone-projects/04-multimodal-document-qa/code/ts/package.json, projects/visual-evidence-library/README.md
span: 2

| Comando | Qué hace |
|---|---|
| `python main.py` | Scaffold MaxSim del capstone más una ablación de poda |
| `npm start` | Pasa el self-check del viewer con `--demo`. Sale 0 |
| `npm run serve` | Viewer HTTP en 127.0.0.1. Puerto libre si `PORT` no está |
| `npm test` | Tests de fixture, escape de HTML y rutas |
| `python3 scripts/project_test.py visual-evidence-library --init my-visual-evidence-library` | Crea el workspace incompleto |
| `python3 scripts/project_test.py visual-evidence-library --stage 1 --path my-visual-evidence-library` | Califica la etapa 1 |
| `python3 main.py --manifest ./fixtures/manifest.json --query "return dry seeds" --out ./visual-output` | Escribe index.html y evidence.json |
| `python3 demo.py` | Corre la búsqueda sobre los fixtures originales |

## Late interaction MaxSim
type: annotated-code
lang: python
from: phases/19-capstone-projects/04-multimodal-document-qa/code/main.py

```python
def max_sim_score(query_tokens, doc_patches):
    total = 0.0
    for q in query_tokens:            # one vector per query token
        best = -1e9
        for p in doc_patches:         # every patch on the page
            s = dot(q, p)
            if s > best:
                best = s
        total += best                 # sum of the best match per token
    return total
idx = build_index(prune=True)         # DocPruner keeps 50% of patches
hits = idx.retrieve(q, k=3)           # list of (Page, score)
```

## Fusión de scores y retry agéntico
type: flow
from: phases/12-multimodal-ai/24-multimodal-rag-cross-modal/code/main.py, phases/12-multimodal-ai/24-multimodal-rag-cross-modal/docs/en.md

1. **Decompon**: "quiet" va a audio, "vegan brunch" a texto, "natural light" a imágenes.
2. **text_retrieve**: conteos de keywords en el texto de la reseña, dividido por el número de keywords.
3. **image_retrieve**: los hints del query mapean a tags como `natural_light` y `airy`.
4. **audio_retrieve**: "quiet" da `1.0 - r.ambient_db / 80.0`. Si no, 0.5.
5. **fuse**: suma ponderada con pesos 0.3, 0.4, 0.3. `top_k` conserva 3.
6. **Chequeo**: el top score bajo `confidence_floor` agrega " bright windows low noise".
7. **Ronda 2**: fusiona otra vez con pesos 0.3, 0.5, 0.2.
8. **grounded_generate**: cada hit cita la reseña, los tags de imagen y los dB ambientales.

## Opciones, lado a lado
type: comparison
from: phases/12-multimodal-ai/23-colpali-vision-native-rag/docs/en.md

| Factor | ColPali | VisRAG | Text-RAG |
|---|---|---|---|
| Vectores de página | $N_p$ vectores de patch | Un vector pooled | Un vector por chunk |
| Scoring | MaxSim | Bi-encoder | Coseno sobre chunks |
| Paso OCR | Ninguno | Ninguno | OCR / pdftotext |
| Almacenamiento | ~15x text-RAG tras PQ | Menor | ~150 kB por 50 chunks |
| Recall | Fuerte | Más débil | Pierde charts y tablas |
| Úsalo para | Calidad | Escala | Documentos de texto puro |

## Usa X cuando
type: tips
from: phases/12-multimodal-ai/23-colpali-vision-native-rag/docs/en.md, phases/12-multimodal-ai/24-multimodal-rag-cross-modal/docs/en.md

- Usa ColPali o ColQwen2 para reportes financieros, papers, contratos y expedientes médicos.
- Usa VisRAG cuando la velocidad de indexado y el storage importen más que el recall.
- Usa text-RAG para artículos de wiki, chats y archivos de millones de páginas.
- Usa text-RAG cuando la regulación exija texto OCR extraíble.
- Usa CLIP o SigLIP 2 para texto e imagen. Usa CLAP para texto y audio.
- Usa score fusion primero. Sube a MoE fusion cuando el A/B muestre ganancias claras.

## Fórmulas y números
type: concepts
from: phases/12-multimodal-ai/23-colpali-vision-native-rag/docs/en.md, phases/19-capstone-projects/04-multimodal-document-qa/docs/en.md

- **MaxSim**: $\sum_i \max_j \cos(q_i, p_j)$ sobre tokens del query y patches de la página.
- **Storage de ColPali**: 50 * 729 * 128 * 4 bytes = ~18 MB raw, ~2.3 MB tras PQ 8x.
- **Storage de text-RAG**: 50 chunks * 768-dim * 4 bytes = ~150 kB.
- **PQ**: reduce el storage ~8x y conserva la similitud vectorial.
- **ViDoRe**: ColPali-v1 ~80% nDCG@5. Text-RAG ~50-60%.
- **Página de ColQwen**: ~2048 patch embeddings de dim 128.
- **DocPruner**: 50% de compresión con < 0.5% de pérdida de accuracy.
- **Targets del capstone**: 10k páginas, top-5 páginas al VLM, respuestas bajo 2s.

## Valores por defecto
type: defaults
from: phases/19-capstone-projects/04-multimodal-document-qa/code/main.py, phases/12-multimodal-ai/24-multimodal-rag-cross-modal/code/main.py, projects/visual-evidence-library/solution/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `EMB_DIM` | 16 | Vectores de patch falsos en el capstone |
| `keep_fraction` | 0.5 | `doc_prune` conserva al menos 1 patch |
| k del retrieve | 5 | Top páginas por MaxSim |
| `confidence_floor` | 0.8 | `main` pasa 0.7 |
| Límite de `search` | 20 | Debe estar entre 1 y 100 |
| `--query` | seed return | CLI de la evidence library |
| `--model` | local-vision-model | Se usa con `--vision-image` |
| `--out` | visual-output | Contiene index.html y evidence.json |

## Errores de manifest y proposal
type: troubleshooting
from: projects/visual-evidence-library/solution/main.py, projects/visual-evidence-library/README.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Asset IDs must be nonempty and unique | `id` vacío o repetido | Dale un id único a cada asset |
| Image dimensions must be positive integers at most 20000 | `width` o `height` malo | Declara tamaños en píxeles enteros |
| Asset must be an image inside the manifest directory | El path escapa del root o suffix equivocado | Usa .svg, .png, .jpg o .jpeg bajo el root |
| Asset exceeds 5 MB | Archivo grande | Reduce la imagen |
| Bounding box lies outside the declared image dimensions | x + w o y + h demasiado grande | Arregla el `bbox` |
| Model-proposed text needs explicit review before indexing | `reviewed` no es true | Revisa la imagen, luego pon reviewed=true |
| Vision extraction requires --provider-url, --width and --height | Faltan flags | Pasa las tres |
| Image bytes do not match the extension | Los magic bytes de PNG o JPEG difieren | Usa la extensión correcta |

## Abreviaturas
type: glossary
from: phases/12-multimodal-ai/23-colpali-vision-native-rag/docs/en.md, phases/12-multimodal-ai/24-multimodal-rag-cross-modal/docs/en.md, phases/19-capstone-projects/04-multimodal-document-qa/docs/en.md

- **MaxSim**: máxima similitud por token del query, sumada a través del query.
- **ViDoRe**: Visual Document Retrieval Evaluation. Métrica nDCG@5.
- **PQ / OPQ**: product quantization. Comprime vectores de patch.
- **VisRAG**: pool de cada página en un vector con un VLM.
- **M3DocRAG**: recupera páginas a través de documentos para razonamiento multi-página.
- **MoE fusion**: una red de gating ruta a expertos de modalidad.
- **MuRAG**: el paper de 2022 que inició el RAG multimodal.
- **Región de evidencia**: un bbox en la página fuente para el span de la respuesta.

## Preguntas
type: qa
from: phases/12-multimodal-ai/23-colpali-vision-native-rag/code/main.py, phases/12-multimodal-ai/23-colpali-vision-native-rag/docs/en.md, phases/12-multimodal-ai/24-multimodal-rag-cross-modal/docs/en.md, projects/visual-evidence-library/README.md

- **¿Por qué MaxSim y no similitud media?** Los patches irrelevantes lavan la media.
- **¿Cómo cito fuentes mixtas?** Texto `[1]`, imagen `[img 3]`, audio `[audio 2 at 0:34]`.
- **¿Cómo califico RAG cross-modal?** Recall@k por modalidad y accuracy del top-k fusionado.
- **¿La evidence library hace OCR?** No. Indexa rectángulos de texto suministrados.
- **¿Qué es query coverage?** Términos matcheados divididos por términos del query. No es confianza.