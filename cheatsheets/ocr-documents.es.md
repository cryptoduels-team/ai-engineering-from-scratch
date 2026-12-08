---
id: ocr-documents
title: OCR and Document Understanding
code: OD
subtitle: Train CTC OCR, pick a document stack, retrieve pages with MaxSim and approve fields against exact source spans.
hue: 165
sources: phases/04-computer-vision/19-ocr-document-understanding, phases/12-multimodal-ai/22-document-diagram-understanding, phases/12-multimodal-ai/23-colpali-vision-native-rag, phases/19-capstone-projects/04-multimodal-document-qa, projects/document-extraction-desk
source_hash: 31f050e1ba845909
---

## Pipeline de OCR clásico
type: architecture
from: phases/04-computer-vision/19-ocr-document-understanding/docs/en.md

```arch
node | img | 1,1 | Image | | client
node | det | 2,1 | Text detection | DB, EAST, CRAFT | model
node | box | 3,1 | Bounding boxes | word or line | store
node | crop | 4,1 | Crop each region | fixed height | process
node | rec | 4,2 | Recognition | CRNN + CTC | model
node | txt | 3,2 | Text strings | | store
node | lay | 2,2 | Layout ordering | reading order | process
node | out | 1,2 | Reading-order text | | client
edge | img | det |
edge | det | box |
edge | box | crop |
edge | crop | rec |
edge | rec | txt |
edge | txt | lay |
edge | lay | out |
```

## Tareas en el código
type: task-table
from: phases/04-computer-vision/19-ocr-document-understanding/docs/en.md, phases/04-computer-vision/19-ocr-document-understanding/code/main.py, phases/12-multimodal-ai/22-document-diagram-understanding/code/main.py, phases/12-multimodal-ai/23-colpali-vision-native-rag/code/main.py, phases/19-capstone-projects/04-multimodal-document-qa/code/main.py

| Tarea | Código |
|---|---|
| Loss CTC | `ctc_loss(log_probs, targets, ...)` |
| Decode CTC greedy | `greedy_ctc_decode(log_probs, blank=0)` |
| Recognizer de línea | `TinyCRNN(vocab_size=40, hidden=128, feat=32)` |
| OCR de producción | `PaddleOCR(lang="en").ocr(image_path)` |
| Input de LayoutLMv3 | `layoutlm_input(tokens)` |
| Schema JSON de Donut | `donut_schema("invoice")` |
| Top-k páginas por MaxSim | `retrieve(query, pages, k=3)` |

## Entrena un CRNN con CTC
type: annotated-code
lang: python
from: phases/04-computer-vision/19-ocr-document-understanding/docs/en.md, phases/04-computer-vision/19-ocr-document-understanding/code/main.py

```python
vocab = ["_"] + list("0123456789abcdefghijklmnopqrstuvwxyz")  # blank at index 0
model = TinyCRNN(vocab_size=len(vocab))
opt = torch.optim.Adam(model.parameters(), lr=1e-3)
imgs, targets, target_lens = build_batch(strings, vocab)    # height 32
log_probs = model(imgs)                                     # (W', N, vocab)
input_lens = torch.full((8,), log_probs.size(0), dtype=torch.long)
loss = F.ctc_loss(log_probs, targets, input_lens, target_lens,
                  blank=0, reduction="mean", zero_infinity=True)
opt.zero_grad(); loss.backward(); opt.step()                # ~3 to ~0.2 in 200 steps
```

## Late interaction MaxSim
type: annotated-code
lang: python
from: phases/12-multimodal-ai/23-colpali-vision-native-rag/code/main.py, phases/19-capstone-projects/04-multimodal-document-qa/code/main.py

```python
def maxsim(query_tokens, patches):
    s = 0.0
    for q in query_tokens:                      # one vector per query token
        best = max(cosine(q, p) for p in patches)  # best page patch
        s += best                               # sum over query tokens
    return s
scored = [(p.doc_id, maxsim(query.tokens, p.patches)) for p in pages]
scored.sort(key=lambda x: -x[1])                # top-k pages
idx = build_index(prune=True)                   # DocPruner on, 50% patches
hits = idx.retrieve(q, k=3)
```

## Comandos
type: command-table
span: 2
from: projects/document-extraction-desk/README.md, projects/document-extraction-desk/solution/cli.py, phases/19-capstone-projects/04-multimodal-document-qa/code/ts/README.md, phases/19-capstone-projects/04-multimodal-document-qa/code/main.py

| Comando | Qué hace |
|---|---|
| `python3 cli.py sample.txt --schema schema.json --output output/review.html` | Construye el desk de revisión HTML y un report JSON |
| `--proposals <file>` | Carga candidatos OCR o de modelo externos |
| `--approve <file>` | Aplica decisiones descargadas del desk HTML |
| `python3 scripts/project_test.py document-extraction-desk --all --solution --strict` | Califica la solución de referencia |
| `python main.py` | Corre el scaffold MaxSim y DocPruner del capstone |
| `npm start` | Corre una vez el self-check del viewer y sale 0 |
| `npm run serve` | Arranca el servidor HTTP del viewer en 127.0.0.1 |

## Document QA vision-first
type: flow
from: phases/19-capstone-projects/04-multimodal-document-qa/docs/en.md

1. **Ingest**: renderiza cada página PDF a un PNG 1536x2048. Conserva `{doc_id, page_num, image_path}`.
2. **Embed**: corre ColQwen2.5-v0.2. Obtén ~2048 vectores de patch de dim 128 por página.
3. **Prune**: DocPruner conserva la mitad de mayor señal de los patches.
4. **Query**: embed los tokens del query. Corre MaxSim. Devuelve las top-k páginas.
5. **Sintetiza**: da el query y las imágenes de las top-5 páginas al VLM. Cita (doc_id, page).
6. **Evidencia**: dibuja los bounding boxes citados como overlays en el viewer.
7. **Fallback OCR**: corre Nougat o dots.ocr en páginas densas en ecuaciones.
8. **Eval**: reporta ViDoRe v3 nDCG@5 y M3DocVQA contra OCR-then-text.

## Fórmulas y números
type: concepts
from: phases/04-computer-vision/19-ocr-document-understanding/docs/en.md, phases/12-multimodal-ai/23-colpali-vision-native-rag/docs/en.md

- **Colapso CTC**: une repeticiones, luego quita blanks. "h h h _ _ e e l l _ l l o _ _" da "hello".
- **CER**: distancia Levenshtein dividida por la longitud de referencia. WER es lo mismo por palabra.
- **MaxSim**: $\sum_i \max_j \cos(q_i, p_j)$ sobre tokens del query $q_i$ y patches de página $p_j$.
- **Storage de ColPali**: 50 páginas x 729 patches x 128 dims x 4 bytes = ~18 MB raw, ~2.3 MB tras PQ 8x.
- **Storage de text-RAG**: 50 chunks x 768 dims x 4 bytes = ~150 kB. ColPali es ~120x más raw, ~15x tras PQ.
- **ViDoRe**: ColPali-v1 puntúa ~80% nDCG@5. Text-RAG puntúa ~50-60%.

## Valores por defecto y límites
type: defaults
from: phases/04-computer-vision/19-ocr-document-understanding/docs/en.md, phases/19-capstone-projects/04-multimodal-document-qa/docs/en.md, projects/document-extraction-desk/solution/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Target de CER | < 2% | En scans limpios |
| Altura de input del CRNN | 32 | La CNN poola la altura a 1. El ancho es tiempo |
| Render de página | 180 DPI | PyMuPDF en el capstone |
| DocPruner | 50% | Bajo 0.5% de pérdida de accuracy |
| Campos del schema | 1 a 30 | Nombres en minúsculas, labels únicos |
| Tamaño del documento | 100000 | Caracteres máximo |
| Candidatos | 300 | Proposals máximo por revisión |

## Elige un stack de documentos
type: concepts
from: phases/12-multimodal-ai/22-document-diagram-understanding/docs/en.md, phases/12-multimodal-ai/23-colpali-vision-native-rag/docs/en.md, phases/04-computer-vision/19-ocr-document-understanding/docs/en.md

- **Facturas impresas a escala**: LayoutLMv3 + reglas. Eficiente en costo.
- **Mixto, manuscrito, formularios**: VLM-native (PaliGemma 2 o Qwen2.5-VL).
- **Papers de arXiv**: Nougat para matemática, un VLM para figuras.
- **Regulado**: pipeline de OCR + VLM validator como cross-check.
- **Recibos con estructura fija**: fine-tune Donut.
- **Documentos de texto puro**: text-RAG. Es más simple y usa menos storage.
- **PDFs visualmente ricos**: ColPali para calidad, VisRAG para escala.

## Solución de problemas
type: troubleshooting
from: projects/document-extraction-desk/solution/main.py, projects/document-extraction-desk/solution/cli.py, projects/document-extraction-desk/stages/03-review-and-approve/docs/en.md, phases/12-multimodal-ai/22-document-diagram-understanding/docs/en.md, phases/12-multimodal-ai/23-colpali-vision-native-rag/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| "Approval belongs to another document version" | Cambió el texto, `sourceSha256` difiere | Revisa otra vez la versión nueva |
| "Proposal does not match its exact source span" | La cita no está en `start`, `end` | Arregla los offsets de la proposal |
| "Use an ISO date: YYYY-MM-DD" | El texto del campo de fecha no es ISO | Corrige el texto fuente |
| El estado del campo es ambiguo | Dos citas de Seats | Elige un span con `--approve` |
| Donut falla en un paper | Los modelos sin OCR son especialistas | Usa Nougat para papers |
| Faltan datos de chart en RAG | El OCR tira datos del chart | Embed imagen de página con ColPali |

## Abreviaturas
type: glossary
from: phases/04-computer-vision/19-ocr-document-understanding/docs/en.md, phases/12-multimodal-ai/22-document-diagram-understanding/docs/en.md, phases/12-multimodal-ai/23-colpali-vision-native-rag/docs/en.md

- **CTC**: Connectionist Temporal Classification. Entrena sin labels por timestep.
- **CRNN**: conv features + BiLSTM + CTC. El baseline de 2015.
- **VLM-OCR**: un modelo vision-language entrenado o prompteado para OCR.
- **DocVQA**: el estándar de VQA de documentos. El score más citado.
- **ViDoRe**: Visual Document Retrieval Evaluation. La métrica es nDCG@5.
- **PQ**: product quantization. Reduce el storage ~8x.

## Preguntas
type: qa
from: phases/04-computer-vision/19-ocr-document-understanding/docs/en.md, phases/12-multimodal-ai/22-document-diagram-understanding/docs/en.md, phases/12-multimodal-ai/23-colpali-vision-native-rag/docs/en.md, projects/document-extraction-desk/README.md

- **¿Por qué CTC?** Entrena sin alineación a nivel de carácter.
- **¿Cuándo siguen ganando los pipelines de OCR?** Escala masiva de scans, fallos deterministas, output auditable.
- **¿Por qué MaxSim sobre una media?** Cada token del query elige su mejor patch. Los patches irrelevantes no lo lavan.
- **¿Los offsets prueban que el valor es correcto?** No. Prueban provenance. Un revisor confirma el campo.