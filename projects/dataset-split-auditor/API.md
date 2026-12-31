# Contrato público de implementación

Pasa los registros {train,test} a la CLI, o {records} con --split 0.25 --seed experiment-1. Agrega --check en CI para devolver el código de salida 2 cuando la partición no sea usable.

La normalización encuentra copias normalizadas exactas, no paráfrasis. El hash estable de grupos no garantiza clases balanceadas ni una evaluación respetuosa del tiempo. El texto fuente permanece presente en las particiones exportadas.

### main.py

```python
def fingerprint(text)
def validate(records)
def audit(train, test)
def split_groups(records, test_fraction=0.2, seed='course')
def summarize(train, test)
```

Las pruebas de etapa especifican resultados ordinarios y entradas rechazadas. No sustituyas las importaciones del aprendiz por importaciones de la solución de referencia. La etapa final también ejecuta el controlador de entrada provisto contra tu implementación acumulativa.
