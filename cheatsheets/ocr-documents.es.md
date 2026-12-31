---
id: ocr-documents
title: OCR and Document Understanding
code: OD
subtitle: Entrena OCR con CTC, recupera páginas con MaxSim y valida cada campo contra el fragmento exacto de la fuente.
hue: 165
sources: phases/04-computer-vision/19-ocr-document-understanding, phases/12-multimodal-ai/22-document-diagram-understanding, phases/12-multimodal-ai/23-colpali-vision-native-rag, phases/19-capstone-projects/04-multimodal-document-qa, projects/document-extraction-desk
source_hash: 31f050e1ba845909
---

## Pipeline de OCR clásico
type: architecture
from: phases/04-computer-vision/19-ocr-document-understanding/docs/en.md

```arch
node | img | 1,1 | Imagen | | client
node | det | 2,1 | Detección de texto | DB, EAST, CRAFT | model
node | box | 3,1 | Cajas delimitadoras | palabra o línea | store
node | crop | 4,1 | Recortar cada región | altura fija | process
node | rec | 4,2 | Reconocimiento | CRNN + CTC | model
node | txt | 3,2 | Cadenas de texto | | store
node | lay | 2,2 | Orden de layout | orden de lectura | process
node | out | 1,2 | Texto en orden de lectura | | client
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
| Pérdida CTC | `ctc_loss(log_probs, targets, ...)` |
| Decodificación CTC voraz | `greedy_ctc_decode(log_probs, blank=0)` |
| Reconocedor de línea | `TinyCRNN(vocab_size=40, hidden=128, feat=32)` |
| OCR de producción | `PaddleOCR(lang="en").ocr(image_path)` |
| Entrada de LayoutLMv3 | `layoutlm_input(tokens)` |
| Esquema JSON de Donut | `donut_schema("invoice")` |
| Las k mejores páginas según MaxSim | `retrieve(query, pages, k=3)` |

## Entrena un CRNN con CTC
type: annotated-code
lang: python
from: phases/04-computer-vision/19-ocr-document-understanding/docs/en.md, phases/04-computer-vision/19-ocr-document-understanding/code/main.py

```python
vocab = ["_"] + list("0123456789abcdefghijklmnopqrstuvwxyz")  # símbolo vacío en el índice 0
model = TinyCRNN(vocab_size=len(vocab))
opt = torch.optim.Adam(model.parameters(), lr=1e-3)
imgs, targets, target_lens = build_batch(strings, vocab)    # altura 32
log_probs = model(imgs)                                     # (W', N, vocab)
input_lens = torch.full((8,), log_probs.size(0), dtype=torch.long)
loss = F.ctc_loss(log_probs, targets, input_lens, target_lens,
                  blank=0, reduction="mean", zero_infinity=True)
opt.zero_grad(); loss.backward(); opt.step()                # de ~3 a ~0.2 en 200 pasos
```

## Interacción tardía MaxSim
type: annotated-code
lang: python
from: phases/12-multimodal-ai/23-colpali-vision-native-rag/code/main.py, phases/19-capstone-projects/04-multimodal-document-qa/code/main.py

```python
def maxsim(query_tokens, patches):
    s = 0.0
    for q in query_tokens:                      # un vector por token de consulta
        best = max(cosine(q, p) for p in patches)  # mejor parche de la página
        s += best                               # suma sobre los tokens de consulta
    return s
scored = [(p.doc_id, maxsim(query.tokens, p.patches)) for p in pages]
scored.sort(key=lambda x: -x[1])                # las k mejores páginas
idx = build_index(prune=True)                   # DocPruner conserva el 50% de los parches
hits = idx.retrieve(q, k=3)
```

## Comandos
type: command-table
span: 2
from: projects/document-extraction-desk/README.md, projects/document-extraction-desk/solution/cli.py, phases/19-capstone-projects/04-multimodal-document-qa/code/ts/README.md, phases/19-capstone-projects/04-multimodal-document-qa/code/main.py

| Comando | Qué hace |
|---|---|
| `python3 cli.py sample.txt --schema schema.json --output output/review.html` | Genera el panel de revisión HTML y un informe JSON |
| `--proposals <file>` | Carga propuestas externas de OCR o de un modelo |
| `--approve <file>` | Aplica las decisiones descargadas del panel HTML |
| `python3 scripts/project_test.py document-extraction-desk --all --solution --strict` | Califica la solución de referencia |
| `python main.py` | Prueba MaxSim y DocPruner en el proyecto final |
| `npm start` | Ejecuta la autoprueba del visor y devuelve 0 |
| `npm run serve` | Arranca el servidor HTTP del visor en 127.0.0.1 |

## Preguntas sobre imágenes de documentos
type: flow
from: phases/19-capstone-projects/04-multimodal-document-qa/docs/en.md

1. **Entrada**: convierte cada página PDF en un PNG de 1536x2048. Conserva `{doc_id, page_num, image_path}`.
2. **Vectores**: ColQwen2.5-v0.2 genera ~2048 vectores de parches de 128 dimensiones por página.
3. **Poda**: DocPruner conserva la mitad de los parches con más información.
4. **Consulta**: calcula los embeddings de los tokens y usa MaxSim para elegir las k mejores páginas.
5. **Síntesis**: pasa la consulta y las imágenes de las 5 mejores páginas al VLM. Cita (doc_id, page).
6. **Evidencia**: superpón los rectángulos de las citas en el visor.
7. **OCR de respaldo**: usa Nougat o dots.ocr en páginas con muchas ecuaciones.
8. **Evaluación**: compara ViDoRe v3 nDCG@5 y M3DocVQA con el método que aplica OCR y luego procesa texto.

## Fórmulas y números
type: concepts
from: phases/04-computer-vision/19-ocr-document-understanding/docs/en.md, phases/12-multimodal-ai/23-colpali-vision-native-rag/docs/en.md

- **CTC**: agrupa repeticiones y quita los símbolos vacíos. "h h h _ _ e e l l _ l l o _ _" da "hello".
- **CER**: distancia Levenshtein dividida por la longitud de referencia. WER es lo mismo por palabra.
- **MaxSim**: $\sum_i \max_j \cos(q_i, p_j)$ para los tokens de la consulta $q_i$ y los parches de página $p_j$.
- **ColPali**: 50 páginas x 729 parches x 128 dimensiones x 4 bytes = ~18 MB sin comprimir, ~2.3 MB con PQ 8x.
- **text-RAG**: 50 fragmentos x 768 dimensiones x 4 bytes = ~150 kB. ColPali ocupa ~120x más sin comprimir y ~15x con PQ.
- **ViDoRe**: ColPali-v1 puntúa ~80% nDCG@5. Text-RAG puntúa ~50-60%.

## Valores por defecto y límites
type: defaults
from: phases/04-computer-vision/19-ocr-document-understanding/docs/en.md, phases/19-capstone-projects/04-multimodal-document-qa/docs/en.md, projects/document-extraction-desk/solution/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Objetivo de CER | < 2% | En escaneos limpios |
| Altura de entrada del CRNN | 32 | La CNN reduce la altura a 1. El ancho es tiempo |
| Resolución de página | 180 DPI | PyMuPDF en el proyecto final |
| DocPruner | 50% | Bajo 0.5% de pérdida de exactitud |
| Campos del esquema | 1 a 30 | Nombres en minúsculas, etiquetas únicas |
| Tamaño del documento | 100000 | Caracteres máximo |
| Candidatos | 300 | Propuestas máximas por revisión |

## Herramientas según el documento
type: concepts
from: phases/12-multimodal-ai/22-document-diagram-understanding/docs/en.md, phases/12-multimodal-ai/23-colpali-vision-native-rag/docs/en.md, phases/04-computer-vision/19-ocr-document-understanding/docs/en.md

- **Facturas impresas en grandes cantidades**: LayoutLMv3 con reglas reduce costos.
- **Formularios, manuscritos y documentos mixtos**: usa directamente un VLM como PaliGemma 2 o Qwen2.5-VL.
- **Artículos de arXiv**: Nougat para las fórmulas y un VLM para las figuras.
- **Sectores regulados**: contrasta los resultados del OCR con un VLM.
- **Recibos con estructura fija**: ajuste fino de Donut.
- **Documentos de texto puro**: text-RAG. Es más simple y usa menos almacenamiento.
- **PDF con muchas imágenes**: ColPali para mejorar la calidad y VisRAG para escalar.

## Solución de problemas
type: troubleshooting
from: projects/document-extraction-desk/solution/main.py, projects/document-extraction-desk/solution/cli.py, projects/document-extraction-desk/stages/03-review-and-approve/docs/en.md, phases/12-multimodal-ai/22-document-diagram-understanding/docs/en.md, phases/12-multimodal-ai/23-colpali-vision-native-rag/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| "Approval belongs to another document version" | Cambió el texto, `sourceSha256` difiere | Revisa otra vez la versión nueva |
| "Proposal does not match its exact source span" | Cita fuera de `start`, `end` | Corrige las posiciones |
| "Use an ISO date: YYYY-MM-DD" | El texto del campo de fecha no es ISO | Corrige el texto fuente |
| Campo ambiguo | Dos citas de Seats | Elige un fragmento con `--approve` |
| Donut falla en un artículo | Modelos sin OCR especializados | Usa Nougat |
| Faltan datos de gráficos en RAG | El OCR los omite | Codifica la imagen de la página con ColPali |

## Abreviaturas
type: glossary
from: phases/04-computer-vision/19-ocr-document-understanding/docs/en.md, phases/12-multimodal-ai/22-document-diagram-understanding/docs/en.md, phases/12-multimodal-ai/23-colpali-vision-native-rag/docs/en.md

- **CTC**: clasificación temporal conexionista. No requiere etiquetas por paso temporal.
- **CRNN**: convoluciones, BiLSTM y CTC. Modelo de referencia de 2015.
- **VLM-OCR**: modelo de visión y lenguaje entrenado o guiado con prompts para OCR.
- **DocVQA**: prueba de referencia para responder preguntas sobre documentos.
- **ViDoRe**: Visual Document Retrieval Evaluation. La métrica es nDCG@5.
- **PQ**: cuantización por producto. Reduce el espacio necesario unas 8 veces.

## Preguntas
type: qa
from: phases/04-computer-vision/19-ocr-document-understanding/docs/en.md, phases/12-multimodal-ai/22-document-diagram-understanding/docs/en.md, phases/12-multimodal-ai/23-colpali-vision-native-rag/docs/en.md, projects/document-extraction-desk/README.md

- **¿Por qué CTC?** Entrena sin alinear a nivel de carácter.
- **¿Cuándo conviene el OCR?** Para procesar muchos escaneos con fallos reproducibles y salidas auditables.
- **¿Por qué MaxSim y no la media?** Cada token elige el mejor parche sin que los irrelevantes diluyan su aporte.
- **¿Las posiciones prueban que el valor es correcto?** No, solo su origen. Un revisor confirma el valor.