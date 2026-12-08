---
id: graphs-knowledge-graphs
title: Graphs and Knowledge Graphs
code: GK
subtitle: Graph matrices, Laplacian and message passing, entity linking, relation extraction and hybrid graph memory.
hue: 160
sources: phases/01-math-foundations/21-graph-theory, phases/05-nlp-foundations-to-advanced/25-entity-linking, phases/05-nlp-foundations-to-advanced/26-relation-extraction-kg, phases/14-agent-engineering/09-hybrid-memory-mem0
source_hash: 3bbbf6cfcfc85a68
---

## Matrices de grafo
type: concepts
from: phases/01-math-foundations/21-graph-theory/docs/en.md

- **Adyacencia**: $A[i][j] = 1$ por una arista. Es simétrica para un grafo no dirigido.
- **Matriz de grado**: $D$ es diagonal con el grado de cada nodo. Un triángulo da diag(2, 2, 2).
- **Laplaciano**: $L = D - A$. Es semidefinido positivo. Todos los eigenvalues son $\ge 0$.
- **Eigenvalues en cero**: su conteo iguala el número de componentes conectadas.
- **Valor de Fiedler**: el eigenvalue más chico no cero. Un valor pequeño muestra un cuello de botella.
- **Message passing**: $H^{(k+1)} = \sigma(A_{\text{norm}} H^{(k)} W)$. Cada fila de $A_{\text{norm}}$ suma 1.
- **Capa GCN**: $\sigma(\hat{D}^{-1/2} \hat{A} \hat{D}^{-1/2} H W)$ con self-loops $\hat{A} = A + I$.
- **PageRank**: $(1-d)/n + d \sum \text{score}(u) / \text{out}(u)$ con d=0.85.

## Tareas de grafo en el código
type: task-table
span: 2
from: phases/01-math-foundations/21-graph-theory/code/graph_theory.py, phases/01-math-foundations/21-graph-theory/docs/en.md

| Tarea | Código |
|---|---|
| Construye un grafo | `Graph(n_nodes, directed=False)` |
| Agrega una arista | `add_edge(u, v, weight=1.0)` |
| Distancias de salto y orden de visita | `bfs(graph, start)` devuelve orden, distancias |
| Encuentra componentes | `connected_components(graph)` |
| Divide en dos clusters | `spectral_clustering(graph, k=2)` |
| Una ronda de GNN | `message_passing(graph, features, weight_matrix)` |
| Rankea nodos | `pagerank(graph, damping=0.85, max_iter=100, tol=1e-6)` |
| Eigenvalues del laplaciano, ascendente | `np.linalg.eigvalsh(L)` |

## Split espectral con numpy
type: annotated-code
lang: python
from: phases/01-math-foundations/21-graph-theory/docs/en.md

```python
D = np.diag(A.sum(axis=1))                       # degree matrix
L = D - A                                        # Laplacian
eigenvalues, eigenvectors = np.linalg.eigh(L)    # ascending order
eigenvalues[1]                                   # Fiedler value
fiedler = eigenvectors[:, 1]                     # Fiedler vector
group_a = np.where(fiedler >= 0)[0]              # one cluster
group_b = np.where(fiedler < 0)[0]               # the other cluster
G = nx.karate_club_graph()                       # 34 nodes, 78 edges
nx.number_connected_components(G)
nx.pagerank(G)                                   # node importance
```

## De texto a knowledge graph
type: flow
from: phases/05-nlp-foundations-to-advanced/26-relation-extraction-kg/docs/en.md, phases/05-nlp-foundations-to-advanced/25-entity-linking/docs/en.md

1. **NER**: encuentra las menciones de entidades en el texto.
2. **Coref**: resuelve "él" a la entidad correcta antes de RE.
3. **Entity linking**: mapea cada mención a un id de KB.
4. **Relation extraction**: emite triples (sujeto, relación, objeto) con spans.
5. **Verifica**: matchea cada elemento del triple contra la fuente. Rechaza triples sin soporte.
6. **Ontology mapping**: mapea relaciones a ids canónicos, por ejemplo `P108` employer.
7. **Graph load**: almacena cada triple con su doc id y char-span.

## Linkea una mención
type: flow
from: phases/05-nlp-foundations-to-advanced/25-entity-linking/docs/en.md, phases/05-nlp-foundations-to-advanced/25-entity-linking/code/main.py

1. **Alias index**: busca la mención en minúsculas. Un index típico da 10-30 candidatos.
2. **Sin candidatos**: `disambiguate` devuelve `None, 0.0`.
3. **Score de contexto**: overlap Jaccard de tokens de contexto y tokens de descripción.
4. **Prior**: el score es `jac + 0.1 * prior` desde `PRIORS`.
5. **Opción de embedding**: marca el span con tags [MENTION]. Elige el máximo coseno.
6. **NIL**: ninguna entrada de KB matchea. Usa un umbral sobre el score máximo.
7. **Colapsa**: conserva un id de KB por cada cluster de coreferencia.

## Extrae, verifica, construye
type: annotated-code
lang: python
from: phases/05-nlp-foundations-to-advanced/26-relation-extraction-kg/code/main.py

```python
def verify(triples, text):
    verified = []
    for t in triples:
        s, e = t["span"]
        if text[s:e] != t["evidence"]:          # span must match the source
            continue
        verified.append(t)
    return verified

triples = extract(doc)                          # regex PATTERNS, one P id each
graph = build_graph(verify(triples, doc))       # subject to relation, object
for rel, obj, ev in graph.get("Tim Cook", []):  # ev is the source sentence
    if rel == "P169":                           # CEO of
```

## Memoria híbrida: Mem0
type: architecture
from: phases/14-agent-engineering/09-hybrid-memory-mem0/docs/en.md, phases/14-agent-engineering/09-hybrid-memory-mem0/code/main.py

```arch
node | add | 1,2 | add() | text, user_id, metadata | client
node | vec | 2,1 | VectorStore | semantic similarity | store
node | kv | 2,2 | KVStore | user_id, fact_type, entity | store
node | graph | 2,3 | GraphStore | typed edges, valid flag | store
node | fuse | 3,2 | Fusion score | relevance, importance, recency | process
node | out | 4,2 | search() | fused top_k |
edge | add | vec |
edge | add | kv |
edge | add | graph |
edge | vec | fuse | cosine
edge | kv | fuse | exact hit
edge | graph | fuse | subgraph
edge | fuse | out |
```

## Mem0Config y valores por defecto
type: defaults
from: phases/14-agent-engineering/09-hybrid-memory-mem0/code/main.py, phases/14-agent-engineering/09-hybrid-memory-mem0/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `w_relevance` | 0.6 | Súbelo para agentes de retrieval |
| `w_importance` | 0.2 | Súbelo para agentes de compliance |
| `w_recency` | 0.2 | Súbelo para agentes de chat |
| `recency_halflife_s` | 86400.0 | La recency se reduce a la mitad cada half-life |
| `importance` | 0.5 | Se fija en cada record al agregar |
| `scope` | user | O session o agent |
| `top_k` | 5 | La búsqueda vectorial jala 3 veces más primero |
| Relevancia de hit KV | 0.4 | Relevancia fija para records solo KV |

## Fallos y arreglos
type: troubleshooting
from: phases/05-nlp-foundations-to-advanced/25-entity-linking/docs/en.md, phases/05-nlp-foundations-to-advanced/26-relation-extraction-kg/docs/en.md, phases/14-agent-engineering/09-hybrid-memory-mem0/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| La entidad frecuente siempre gana | Sesgo de popularidad | Fine-tune con datos de dominio |
| La entidad correcta nunca scorea | Recall bajo de candidatos | Mide primero mention recall @ 30 |
| Entidad equivocada para un nombre nuevo | La mención no está en la KB | Predice NIL |
| "Él fundó Apple" se pierde | Sin coreferencia antes de RE | Corre coref primero |
| Triples que el texto no soporta | Alucinación del LLM | Verifica cada span contra la fuente |
| El grafo no se puede consultar | Drift de relaciones de Open IE | Colapsa a ids canónicos |
| El recall vectorial se degrada | Drift de embeddings conforme crece el corpus | Re-embedded los records más usados |
| 50 aristas por mensaje | Extractor ruidoso | Limita los writes al grafo por llamada `add` |

## Abreviaturas
type: glossary
from: phases/01-math-foundations/21-graph-theory/docs/en.md, phases/05-nlp-foundations-to-advanced/25-entity-linking/docs/en.md, phases/05-nlp-foundations-to-advanced/26-relation-extraction-kg/docs/en.md, phases/14-agent-engineering/09-hybrid-memory-mem0/docs/en.md

- **BFS / DFS**: breadth-first con cola, depth-first con stack. Ambos $O(V + E)$.
- **GCN**: red neuronal convolucional de grafo. Message passing con normalización simétrica.
- **EL**: entity linking. Mapea una mención a una entrada única de KB.
- **KB**: base de conocimiento. Wikidata, Wikipedia, DBpedia o una KB de dominio.
- **NIL**: la predicción de que ninguna entrada de KB matchea.
- **RE**: relation extraction. Texto a triples (sujeto, relación, objeto).
- **AEVS**: Anchor-Extraction-Verification-Supplement. Extracción verificada por span.
- **Open IE**: cualquier frase verbal es una relación. Recall alto, precisión baja.
- **Mem0g**: aristas tipadas con validez temporal para consultas de relaciones.

## Preguntas
type: qa
from: phases/01-math-foundations/21-graph-theory/docs/en.md, phases/05-nlp-foundations-to-advanced/25-entity-linking/docs/en.md, phases/14-agent-engineering/09-hybrid-memory-mem0/docs/en.md

- **¿Por qué BFS para distancia de salto?** El nivel BFS de un nodo es su camino más corto en un grafo sin pesos.
- **¿Cómo divide el vector de Fiedler?** Entradas positivas van a un cluster. Negativas van al otro.
- **¿Qué ven K rondas de message passing?** El vecindario de K saltos de cada nodo.
- **¿Por qué reportar dos números de EL?** 99% de disambiguación con 80% de recall de candidatos es un pipeline del 80%.
- **¿Por qué marcar una arista como inválida?** Las consultas temporales recorren el subgrafo válido en ese momento.
- **¿Por qué tres stores de memoria?** Un store es incorrecto para dos de las tres clases de consulta.

## Consejos
type: tips
from: phases/01-math-foundations/21-graph-theory/docs/en.md, phases/05-nlp-foundations-to-advanced/26-relation-extraction-kg/docs/en.md, phases/05-nlp-foundations-to-advanced/25-entity-linking/docs/en.md, phases/14-agent-engineering/09-hybrid-memory-mem0/docs/en.md

- Usa networkx en producción. Usa el código desde cero para aprender qué hace.
- Dale a cada triple un char-span fuente y un doc id.
- Mapea relaciones de Open IE a una ontología cerrada antes de mergearlas.
- Presupuesta 60-80% del trabajo de ingeniería para canonicalización.
- Agrega `P580` start time y `P582` end time a relaciones acotadas en el tiempo.
- Reporta la precisión in-KB (`P@1`) y la tasa de detección de NIL en AIDA-CoNLL.
- Elige un scope para cada write de memoria: usuario, sesión o agente.