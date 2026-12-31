# Contrato público de implementación

Importa query(directory, question, model). Un callback de modelo devuelve JSON {source:chunk_id,quote:exact_text}. --response acepta una respuesta grabada y aplica la misma puerta.

El respondedor predeterminado es local y extractivo. El solapamiento léxico no puede establecer implicación semántica. Una cita válida aún puede ser irrelevante o estar desactualizada; el hash de contenido permite al lector detectar cambios en la fuente.

### adapter.py

```python
def adapt_splits(doc, parts)
def framework_qa(question, doc, response)
```

### answer.py

```python
def answer(question, chunks, model)
```

### documents.py

```python
def load_documents(root)
def chunk_document(doc, size=200, overlap=30)
```

### retrieval.py

```python
def retrieve(chunks, query, k=3)
```

Las pruebas de etapa especifican resultados ordinarios y entradas rechazadas. No reemplaces las importaciones del aprendiz por importaciones de referencia. La etapa final también ejecuta el controlador de entrada provisto contra tu implementación acumulativa.
