# Contrato público de implementación

record.py escribe el mismo contrato {manifest,source,labels,records} que consume cli.py. --baseline compara solo huellas de etiquetas idénticas; --min-accuracy suministra una puerta de CI local.

La confianza informada es autoinformada por el modelo salvo que tu adaptador defina otro método. La ECE varía con los bins y el número de muestras. No se descarga ni se inicia ningún modelo, y la muestra no es un benchmark de hardware.

### main.py

```python
def validate(records)
def correct(record, labels)
def accuracy(records, labels)
def calibration(records, labels, bins=5)
def percentile(values, p)
def scorecard(records, labels, source)
```

Las pruebas de etapa especifican resultados ordinarios y entradas rechazadas. No reemplaces las importaciones del aprendiz por importaciones de referencia. La etapa final también ejecuta el controlador de entrada provisto contra tu implementación acumulativa.
