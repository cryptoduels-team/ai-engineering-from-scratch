---
id: graphs-knowledge-graphs
title: Graphs and Knowledge Graphs
code: GK
subtitle: Matrices de grafos, laplaciano, paso de mensajes, enlace de entidades, extracción de relaciones y memoria híbrida.
hue: 160
sources: phases/01-math-foundations/21-graph-theory, phases/05-nlp-foundations-to-advanced/25-entity-linking, phases/05-nlp-foundations-to-advanced/26-relation-extraction-kg, phases/14-agent-engineering/09-hybrid-memory-mem0
source_hash: 3bbbf6cfcfc85a68
---

## Matrices de grafo
type: concepts
from: phases/01-math-foundations/21-graph-theory/docs/en.md

- **Adyacencia**: $A[i][j] = 1$ por una arista. Es simétrica para un grafo no dirigido.
- **Matriz de grado**: $D$ es diagonal con el grado de cada nodo. Un triángulo da diag(2, 2, 2).
- **Laplaciano**: $L = D - A$. Es semidefinido positivo. Todos sus autovalores son $\ge 0$.
- **Autovalores en cero**: su conteo iguala el número de componentes conexas.
- **Valor de Fiedler**: el autovalor más chico distinto de cero. Un valor pequeño muestra un cuello de botella.
- **Paso de mensajes**: $H^{(k+1)} = \sigma(A_{\text{norm}} H^{(k)} W)$. Cada fila de $A_{\text{norm}}$ suma 1.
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
| Distancias de salto y orden | `bfs(graph, start)` devuelve orden, distancias |
| Encuentra componentes | `connected_components(graph)` |
| Divide en dos grupos | `spectral_clustering(graph, k=2)` |
| Una ronda de GNN | `message_passing(graph, features, weight_matrix)` |
| Ordena nodos por relevancia | `pagerank(graph, damping=0.85, max_iter=100, tol=1e-6)` |
| Autovalores del laplaciano, asc. | `np.linalg.eigvalsh(L)` |

## Partición espectral con numpy
type: annotated-code
lang: python
from: phases/01-math-foundations/21-graph-theory/docs/en.md

```python
D = np.diag(A.sum(axis=1))                       # matriz de grados
L = D - A                                        # laplaciano
eigenvalues, eigenvectors = np.linalg.eigh(L)    # orden ascendente
eigenvalues[1]                                   # valor de Fiedler
fiedler = eigenvectors[:, 1]                     # vector de Fiedler
group_a = np.where(fiedler >= 0)[0]              # un grupo
group_b = np.where(fiedler < 0)[0]               # el otro grupo
G = nx.karate_club_graph()                       # 34 nodos, 78 aristas
nx.number_connected_components(G)
nx.pagerank(G)                                   # importancia del nodo
```

## De texto a grafo de conocimiento
type: flow
from: phases/05-nlp-foundations-to-advanced/26-relation-extraction-kg/docs/en.md, phases/05-nlp-foundations-to-advanced/25-entity-linking/docs/en.md

1. **NER**: encuentra las menciones de entidades en el texto.
2. **Correferencia**: resuelve "él" a la entidad correcta antes de RE.
3. **Enlace de entidades**: asocia cada mención con un ID de la base de conocimiento.
4. **Extracción de relaciones**: emite triples (sujeto, relación, objeto) con spans.
5. **Verifica**: compara cada elemento del triple contra la fuente. Rechaza triples sin soporte.
6. **Mapeo a ontología**: mapea relaciones a ids canónicos, por ejemplo `P108` employer.
7. **Carga en el grafo**: almacena cada triple con su doc id y char-span.

## Enlaza una mención
type: flow
from: phases/05-nlp-foundations-to-advanced/25-entity-linking/docs/en.md, phases/05-nlp-foundations-to-advanced/25-entity-linking/code/main.py

1. **Índice de alias**: busca la mención en minúsculas. Un índice típico da 10-30 candidatos.
2. **Sin candidatos**: `disambiguate` devuelve `None, 0.0`.
3. **Puntuación de contexto**: solapamiento Jaccard de tokens de contexto y tokens de descripción.
4. **Prior**: la puntuación es `jac + 0.1 * prior` desde `PRIORS`.
5. **Con embeddings**: delimita la mención con etiquetas [MENTION] y elige la mayor similitud coseno.
6. **NIL**: ninguna entrada de KB coincide. Usa un umbral sobre la puntuación máxima.
7. **Colapsa**: conserva un id de KB por cada grupo de correferencia.

## Extrae, verifica, construye
type: annotated-code
lang: python
from: phases/05-nlp-foundations-to-advanced/26-relation-extraction-kg/code/main.py

```python
def verify(triples, text):
    verified = []
    for t in triples:
        s, e = t["span"]
        if text[s:e] != t["evidence"]:          # el fragmento debe coincidir con la fuente
            continue
        verified.append(t)
    return verified

triples = extract(doc)                          # expresiones PATTERNS, un ID P por patrón
graph = build_graph(verify(triples, doc))       # sujeto, relación y objeto
for rel, obj, ev in graph.get("Tim Cook", []):  # ev contiene la oración de origen
    if rel == "P169":                           # CEO of
```

## Memoria híbrida: Mem0
type: architecture
from: phases/14-agent-engineering/09-hybrid-memory-mem0/docs/en.md, phases/14-agent-engineering/09-hybrid-memory-mem0/code/main.py

```arch
node | add | 1,2 | add() | texto, user_id, metadata | client
node | vec | 2,1 | VectorStore | similitud semántica | store
node | kv | 2,2 | KVStore | user_id, fact_type, entity | store
node | graph | 2,3 | GraphStore | aristas tipadas, flag valid | store
node | fuse | 3,2 | Puntuación de fusión | relevancia, importancia, recencia | process
node | out | 4,2 | search() | top_k fusionado |
edge | add | vec |
edge | add | kv |
edge | add | graph |
edge | vec | fuse | coseno
edge | kv | fuse | acierto exacto
edge | graph | fuse | subgrafo
edge | fuse | out |
```

## Mem0Config y valores por defecto
type: defaults
from: phases/14-agent-engineering/09-hybrid-memory-mem0/code/main.py, phases/14-agent-engineering/09-hybrid-memory-mem0/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `w_relevance` | 0.6 | Súbelo para agentes de recuperación |
| `w_importance` | 0.2 | Súbelo para agentes de cumplimiento |
| `w_recency` | 0.2 | Súbelo para agentes de chat |
| `recency_halflife_s` | 86400.0 | La recencia se reduce a la mitad cada semivida |
| `importance` | 0.5 | Se fija en cada registro al agregar |
| `scope` | user | O session o agent |
| `top_k` | 5 | La búsqueda vectorial trae 3 veces más primero |
| Relevancia de acierto KV | 0.4 | Relevancia fija para registros solo KV |

## Fallos y arreglos
type: troubleshooting
from: phases/05-nlp-foundations-to-advanced/25-entity-linking/docs/en.md, phases/05-nlp-foundations-to-advanced/26-relation-extraction-kg/docs/en.md, phases/14-agent-engineering/09-hybrid-memory-mem0/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| La entidad frecuente siempre gana | Sesgo de popularidad | Ajusta con datos de dominio |
| La entidad correcta nunca puntúa | Recall bajo de candidatos | Mide primero el recall de menciones @ 30 |
| Entidad equivocada para un nombre nuevo | La mención no está en la KB | Predice NIL |
| "Él fundó Apple" se pierde | Sin correferencia antes de RE | Corre correferencia primero |
| Triples que el texto no soporta | Alucinación del LLM | Verifica cada span contra la fuente |
| El grafo no admite consultas | Variaciones en las relaciones de Open IE | Unifica los identificadores |
| Baja la exhaustividad de la búsqueda vectorial | Deriva de embeddings al crecer el corpus | Recalcula los embeddings más usados |
| 50 aristas por mensaje | Extractor ruidoso | Limita las escrituras al grafo por llamada `add` |

## Abreviaturas
type: glossary
from: phases/01-math-foundations/21-graph-theory/docs/en.md, phases/05-nlp-foundations-to-advanced/25-entity-linking/docs/en.md, phases/05-nlp-foundations-to-advanced/26-relation-extraction-kg/docs/en.md, phases/14-agent-engineering/09-hybrid-memory-mem0/docs/en.md

- **BFS / DFS**: recorrido en anchura con cola, en profundidad con pila. Ambos $O(V + E)$.
- **GCN**: red neuronal convolucional de grafo. Paso de mensajes con normalización simétrica.
- **EL**: enlace de entidades. Vincula cada mención con una entrada de la base de conocimiento.
- **KB**: base de conocimiento. Wikidata, Wikipedia, DBpedia o una KB de dominio.
- **NIL**: la predicción de que ninguna entrada de KB coincide.
- **RE**: extracción de relaciones. Texto a triples (sujeto, relación, objeto).
- **AEVS**: Anchor-Extraction-Verification-Supplement. Extracción verificada por span.
- **Open IE**: cualquier frase verbal es una relación. Recall alto, precisión baja.
- **Mem0g**: aristas tipadas con validez temporal para consultas de relaciones.

## Preguntas
type: qa
from: phases/01-math-foundations/21-graph-theory/docs/en.md, phases/05-nlp-foundations-to-advanced/25-entity-linking/docs/en.md, phases/14-agent-engineering/09-hybrid-memory-mem0/docs/en.md

- **¿Por qué BFS para distancia de salto?** El nivel BFS de un nodo es su camino más corto en un grafo sin pesos.
- **¿Cómo divide el vector de Fiedler?** Las entradas positivas van a un grupo, las negativas al otro.
- **¿Qué ven K rondas de paso de mensajes?** El vecindario de K saltos de cada nodo.
- **¿Por qué reportar dos números de EL?** 99% de desambiguación con 80% de recall de candidatos es un pipeline del 80%.
- **¿Por qué marcar una arista como inválida?** Las consultas temporales recorren el subgrafo válido en ese momento.
- **¿Por qué tres stores de memoria?** Un store es incorrecto para dos de las tres clases de consulta.

## Consejos
type: tips
from: phases/01-math-foundations/21-graph-theory/docs/en.md, phases/05-nlp-foundations-to-advanced/26-relation-extraction-kg/docs/en.md, phases/05-nlp-foundations-to-advanced/25-entity-linking/docs/en.md, phases/14-agent-engineering/09-hybrid-memory-mem0/docs/en.md

- Usa networkx en producción. Usa el código desde cero para aprender qué hace.
- Dale a cada triple un char-span fuente y un doc id.
- Mapea relaciones de Open IE a una ontología cerrada antes de fusionarlas.
- Presupuesta 60-80% del trabajo de ingeniería para canonicalización.
- Agrega `P580` start time y `P582` end time a relaciones acotadas en el tiempo.
- Reporta la precisión in-KB (`P@1`) y la tasa de detección de NIL en AIDA-CoNLL.
- Elige un scope para cada write de memoria: usuario, sesión o agente.